<?php

namespace App\Http\Controllers\Api\Shop;

use App\Enums\Golongan;
use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class CatalogController extends Controller
{
    public function categories(): AnonymousResourceCollection
    {
        $categories = Category::active()
            ->withCount(['products' => fn ($q) => $q->where('is_active', true)])
            ->orderBy('sort_order')
            ->get();

        return CategoryResource::collection($categories);
    }

    /** The catalogue and search. Prescription drugs appear here (with their badge), never in promotions. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $f = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'kategori' => ['nullable', 'string', 'max:100'],
            'golongan' => ['nullable', Rule::enum(Golongan::class)],
            'resep' => ['nullable', 'in:0,1'],
            'urut' => ['nullable', 'in:nama,harga_terendah,harga_tertinggi'],
            'per_page' => ['nullable', 'integer', 'min:6', 'max:48'],
        ]);

        $products = Product::active()
            ->with('category')
            ->when($f['q'] ?? null, function ($q, $term) {
                $q->where(fn ($w) => $w->where('name', 'like', "%{$term}%")->orWhere('description', 'like', "%{$term}%"));
            })
            ->when($f['kategori'] ?? null, fn ($q, $slug) => $q->whereHas('category', fn ($c) => $c->where('slug', $slug)))
            ->when($f['golongan'] ?? null, fn ($q, $g) => $q->where('golongan', $g))
            ->when(isset($f['resep']), fn ($q) => $q->where('requires_prescription', $f['resep'] === '1'))
            ->when($f['urut'] ?? 'nama', fn ($q, $sort) => match ($sort) {
                'harga_terendah' => $q->orderBy('price')->orderBy('name'),
                'harga_tertinggi' => $q->orderByDesc('price')->orderBy('name'),
                // Default browsing order lists prescription drugs after everything else, so they are
                // never what the catalogue leads with. They stay reachable by category and search.
                default => $q->orderBy('requires_prescription')->orderBy('name'),
            })
            ->paginate($f['per_page'] ?? 24)
            ->withQueryString();

        return ProductResource::collection($products);
    }

    /** For the home page, banners and promotions: prescription-only drugs are excluded by rule. */
    public function featured(): AnonymousResourceCollection
    {
        $products = Product::promotable()
            ->with('category')
            ->where('stock', '>', 0)
            ->orderBy('name')
            ->limit(8)
            ->get();

        return ProductResource::collection($products);
    }

    public function show(Product $product): ProductResource
    {
        abort_unless($product->is_active && $product->category?->is_active, 404);

        return new ProductResource($product->load('category'));
    }
}
