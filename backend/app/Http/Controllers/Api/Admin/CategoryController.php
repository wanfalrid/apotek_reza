<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    /** Keys of the SPA's CategoryIcon map. */
    public const ICONS = ['tablet', 'prescription', 'vitamin', 'device', 'care', 'baby'];

    public function index(): JsonResponse
    {
        $categories = Category::query()->withCount('products')->orderBy('sort_order')->orderBy('name')->get();

        return response()->json(['data' => $categories->map(fn (Category $c) => $this->present($c))]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $data['slug'] = $this->uniqueSlug($data['slug'] ?? $data['name']);
        $category = Category::create($data)->loadCount('products');

        return response()->json(['data' => $this->present($category)], 201);
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $data = $this->validated($request, $category);
        if (isset($data['slug'])) {
            $data['slug'] = $this->uniqueSlug($data['slug'], $category->id);
        }
        $category->update($data);

        return response()->json(['data' => $this->present($category->loadCount('products'))]);
    }

    public function destroy(Category $category): JsonResponse
    {
        if ($category->products()->exists()) {
            throw ValidationException::withMessages([
                'category' => 'Kategori ini masih berisi produk. Pindahkan produknya atau nonaktifkan kategori.',
            ]);
        }
        $category->delete();

        return response()->json(null, 204);
    }

    private function validated(Request $request, ?Category $category = null): array
    {
        return $request->validate([
            'name' => [$category ? 'sometimes' : 'required', 'string', 'max:80'],
            'slug' => ['nullable', 'string', 'max:80', 'regex:/^[a-z0-9-]+$/'],
            'description' => ['nullable', 'string', 'max:300'],
            'icon' => ['nullable', Rule::in(self::ICONS)],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
            'is_active' => ['sometimes', 'boolean'],
        ], ['slug.regex' => 'Slug hanya huruf kecil, angka, dan tanda hubung.']);
    }

    private function uniqueSlug(string $source, ?int $ignore = null): string
    {
        $base = Str::slug($source) ?: 'kategori';
        $slug = $base;
        for ($i = 2; Category::where('slug', $slug)->when($ignore, fn ($q) => $q->whereKeyNot($ignore))->exists(); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }

    private function present(Category $c): array
    {
        return [
            'id' => $c->id,
            'name' => $c->name,
            'slug' => $c->slug,
            'description' => $c->description,
            'icon' => $c->icon,
            'sort_order' => $c->sort_order,
            'is_active' => $c->is_active,
            'products_count' => $c->products_count,
        ];
    }
}
