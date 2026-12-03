<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\Golongan;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\StoreSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProductController extends Controller
{
    private const SORTS = ['name', 'price', 'stock', 'updated_at'];

    public function index(Request $request, StoreSettings $settings): JsonResponse
    {
        $f = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer'],
            'golongan' => ['nullable', Rule::in([...array_column(Golongan::cases(), 'value'), 'none'])],
            'status' => ['nullable', Rule::in(['aktif', 'nonaktif'])],
            'stok' => ['nullable', Rule::in(['menipis', 'habis'])],
            'sort' => ['nullable', Rule::in(self::SORTS)],
            'dir' => ['nullable', Rule::in(['asc', 'desc'])],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:100'],
        ]);
        $threshold = (int) $settings->get('low_stock_threshold', 10);

        $products = Product::query()
            ->with('category:id,name')
            ->when($f['q'] ?? null, fn ($q, $t) => $q->where('name', 'like', "%{$t}%"))
            ->when($f['category_id'] ?? null, fn ($q, $id) => $q->where('category_id', $id))
            ->when(($f['golongan'] ?? null) === 'none', fn ($q) => $q->whereNull('golongan'))
            ->when(in_array($f['golongan'] ?? null, array_column(Golongan::cases(), 'value'), true), fn ($q) => $q->where('golongan', $f['golongan']))
            ->when(($f['status'] ?? null) === 'aktif', fn ($q) => $q->where('is_active', true))
            ->when(($f['status'] ?? null) === 'nonaktif', fn ($q) => $q->where('is_active', false))
            ->when(($f['stok'] ?? null) === 'menipis', fn ($q) => $q->where('stock', '<=', $threshold))
            ->when(($f['stok'] ?? null) === 'habis', fn ($q) => $q->where('stock', 0))
            ->orderBy($f['sort'] ?? 'name', $f['dir'] ?? 'asc')
            ->orderBy('id')
            ->paginate($f['per_page'] ?? 20);

        return response()->json([
            'data' => $products->getCollection()->map(fn (Product $p) => $this->present($p)),
            'meta' => [
                'current_page' => $products->currentPage(),
                'last_page' => $products->lastPage(),
                'total' => $products->total(),
                'low_stock_threshold' => $threshold,
            ],
        ]);
    }

    public function show(Product $product): JsonResponse
    {
        return response()->json(['data' => $this->present($product->load('category:id,name'), true)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $data['slug'] = $this->uniqueSlug($data['name']);
        $data['image_path'] = $this->storeImage($request);
        unset($data['image'], $data['remove_image']);

        $product = Product::create($data);

        return response()->json(['data' => $this->present($product->load('category:id,name'), true)], 201);
    }

    /** Multipart from the form, so POST with _method=PATCH is accepted too. */
    public function update(Request $request, Product $product): JsonResponse
    {
        $data = $this->validated($request, $product);

        if ($request->hasFile('image') || $request->boolean('remove_image')) {
            $old = $product->image_path;
            $data['image_path'] = $this->storeImage($request);
            if ($old) {
                Storage::disk('public')->delete($old);
            }
        }
        unset($data['image'], $data['remove_image']);

        $product->update($data);

        return response()->json(['data' => $this->present($product->refresh()->load('category:id,name'), true)]);
    }

    /** Only products nobody has ordered; otherwise deactivate them (order history keeps its snapshot). */
    public function destroy(Product $product): JsonResponse
    {
        if (\App\Models\OrderItem::where('product_id', $product->id)->exists()) {
            throw ValidationException::withMessages([
                'product' => 'Produk ini sudah pernah dipesan. Nonaktifkan saja agar riwayat pesanan tetap utuh.',
            ]);
        }
        if ($product->image_path) {
            Storage::disk('public')->delete($product->image_path);
        }
        $product->cartItems()->delete();
        $product->delete();

        return response()->json(null, 204);
    }

    private function validated(Request $request, ?Product $product = null): array
    {
        $req = $product ? 'sometimes' : 'required';

        // Multipart forms send booleans and empty values as strings.
        foreach (['requires_prescription', 'is_active', 'remove_image'] as $flag) {
            if ($request->has($flag)) {
                $request->merge([$flag => filter_var($request->input($flag), FILTER_VALIDATE_BOOL)]);
            }
        }
        if ($request->input('golongan') === '') {
            $request->merge(['golongan' => null]);
        }

        return $request->validate([
            'category_id' => [$req, 'integer', 'exists:categories,id'],
            'name' => [$req, 'string', 'max:150'],
            // Narkotika & psikotropika are not sold online: the enum has no such classes.
            'golongan' => ['nullable', Rule::enum(Golongan::class)],
            'requires_prescription' => ['sometimes', 'boolean'],
            'price' => [$req, 'integer', 'min:0', 'max:100000000'],
            'stock' => [$req, 'integer', 'min:0', 'max:1000000'],
            'unit' => [$req, 'string', 'max:30'],
            'description' => ['nullable', 'string', 'max:2000'],
            'dosage' => ['nullable', 'string', 'max:1000'],
            'warnings' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'remove_image' => ['sometimes', 'boolean'],
        ], [
            'image.max' => 'Ukuran foto maksimal 3 MB.',
            'image.mimes' => 'Foto harus JPG, PNG, atau WebP.',
        ]);
    }

    private function storeImage(Request $request): ?string
    {
        $file = $request->file('image');

        return $file ? $file->storeAs('products', Str::uuid().'.'.$file->extension(), 'public') : null;
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'produk';
        $slug = $base;
        for ($i = 2; Product::where('slug', $slug)->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    private function present(Product $p, bool $detail = false): array
    {
        return [
            'id' => $p->id,
            'name' => $p->name,
            'slug' => $p->slug,
            'category' => $p->category ? ['id' => $p->category->id, 'name' => $p->category->name] : null,
            'category_id' => $p->category_id,
            'golongan' => $p->golongan?->value,
            'requires_prescription' => $p->requires_prescription,
            'price' => $p->price,
            'stock' => $p->stock,
            'unit' => $p->unit,
            'is_active' => $p->is_active,
            'image_url' => $p->image_path ? '/storage/'.$p->image_path : null,
            'updated_at' => $p->updated_at?->toIso8601String(),
        ] + ($detail ? ['description' => $p->description, 'dosage' => $p->dosage, 'warnings' => $p->warnings] : []);
    }
}
