<?php

namespace App\Http\Controllers\Api\Consult;

use App\Enums\ConsultationStatus;
use App\Enums\ConsultationTopic;
use App\Http\Controllers\Controller;
use App\Http\Resources\ConsultationMessageResource;
use App\Http\Resources\ConsultationResource;
use App\Models\Consultation;
use App\Models\ConsultationMessage;
use App\Services\BusinessHours;
use App\Services\ConsultationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ConsultationController extends Controller
{
    private const IMAGE_RULES = ['nullable', 'image', 'mimes:jpg,jpeg,png,webp,heic', 'max:8192'];

    public function __construct(private ConsultationService $service) {}

    /** The buyer's own sessions. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $list = $request->user()->consultations()->with('pharmacist:id,name')->latest('last_message_at')->paginate(20);

        return ConsultationResource::collection($list);
    }

    /** Opening hours as the chat page shows them ("we're closed, answered tomorrow 08.00"). */
    public function availability(BusinessHours $hours): JsonResponse
    {
        $next = $hours->isOpen() ? null : $hours->nextOpening();

        return response()->json(['data' => ['open' => $hours->isOpen(), 'next_opening' => $next ? $hours->describe($next).' WIB' : null]]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', Consultation::class);
        $data = $request->validate([
            'topic' => ['required', Rule::enum(ConsultationTopic::class)],
            'subject' => ['required', 'string', 'min:3', 'max:150'],
            'body' => ['required_without:image', 'nullable', 'string', 'max:4000'],
            'image' => self::IMAGE_RULES,
        ], ['body.required_without' => 'Ceritakan pertanyaan Anda, atau lampirkan foto.', 'image.max' => 'Ukuran foto maksimal 8 MB.']);

        $c = $this->service->open($request->user(), ConsultationTopic::from($data['topic']), $data['subject'], $data['body'] ?? null, $request->file('image'));

        return (new ConsultationResource($c->load(['user:id,name', 'pharmacist:id,name'])))->response()->setStatusCode(201);
    }

    public function show(Consultation $consultation): ConsultationResource
    {
        Gate::authorize('view', $consultation);

        return new ConsultationResource($consultation->load(['user:id,name', 'pharmacist:id,name']));
    }

    /** Messages, optionally only those after a given id (the polling fallback). */
    public function messages(Request $request, Consultation $consultation): AnonymousResourceCollection
    {
        Gate::authorize('view', $consultation);
        $after = (int) $request->query('after', 0);

        $messages = $consultation->messages()->with(['sender.roles', 'product'])
            ->when($after > 0, fn ($q) => $q->where('id', '>', $after))
            ->limit(500)->get();

        return ConsultationMessageResource::collection($messages);
    }

    public function post(Request $request, Consultation $consultation): JsonResponse
    {
        Gate::authorize('reply', $consultation);
        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:4000'],
            'image' => self::IMAGE_RULES,
            'product_id' => ['nullable', 'integer', 'exists:products,id'],
        ], ['image.max' => 'Ukuran foto maksimal 8 MB.']);

        $message = $this->service->post($consultation, $request->user(), $data['body'] ?? null, $request->file('image'), $data['product_id'] ?? null);

        return (new ConsultationMessageResource($message->load(['sender.roles', 'product'])))->response()->setStatusCode(201);
    }

    public function close(Request $request, Consultation $consultation): ConsultationResource
    {
        Gate::authorize('close', $consultation);
        $data = $request->validate(['summary' => ['nullable', 'string', 'max:2000']]);

        $c = $this->service->close($consultation, $request->user(), $data['summary'] ?? null);

        return new ConsultationResource($c->load(['user:id,name', 'pharmacist:id,name']));
    }

    public function image(ConsultationMessage $message): StreamedResponse
    {
        Gate::authorize('view', $message->consultation);
        abort_unless($message->image_path && Storage::disk(Consultation::IMAGE_DISK)->exists($message->image_path), 404);

        return Storage::disk(Consultation::IMAGE_DISK)->response($message->image_path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /*
    | Pharmacist queue
    */
    public function queue(Request $request): AnonymousResourceCollection
    {
        $scope = $request->validate(['scope' => ['nullable', Rule::in(['menunggu', 'saya', 'selesai'])]])['scope'] ?? 'menunggu';
        $user = $request->user();

        $list = Consultation::query()
            ->with(['user:id,name', 'pharmacist:id,name'])
            ->when($scope === 'menunggu', fn ($q) => $q->where('status', ConsultationStatus::Menunggu->value)->oldest())
            ->when($scope === 'saya', fn ($q) => $q->where('pharmacist_id', $user->id)->where('status', ConsultationStatus::Aktif->value)->latest('last_message_at'))
            ->when($scope === 'selesai', fn ($q) => $q->where('pharmacist_id', $user->id)->where('status', ConsultationStatus::Selesai->value)->latest('closed_at'))
            ->paginate(20);

        return ConsultationResource::collection($list);
    }

    public function claim(Request $request, Consultation $consultation): ConsultationResource
    {
        Gate::authorize('claim', $consultation);

        return new ConsultationResource($this->service->claim($consultation, $request->user())->load(['user:id,name', 'pharmacist:id,name']));
    }

    /** Admin: every session, read-only. */
    public function all(Request $request): AnonymousResourceCollection
    {
        $status = $request->validate(['status' => ['nullable', Rule::enum(ConsultationStatus::class)]])['status'] ?? null;

        return ConsultationResource::collection(
            Consultation::query()->with(['user:id,name', 'pharmacist:id,name'])
                ->when($status, fn ($q, $s) => $q->where('status', $s))
                ->latest('last_message_at')->paginate(20)
        );
    }
}
