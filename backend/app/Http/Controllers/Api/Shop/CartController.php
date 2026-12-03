<?php

namespace App\Http\Controllers\Api\Shop;

use App\Http\Controllers\Controller;
use App\Http\Resources\CartItemResource;
use App\Models\CartItem;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class CartController extends Controller
{
    public const MAX_QUANTITY = 99;

    public function index(Request $request): JsonResponse
    {
        return $this->cartResponse($request);
    }

    /** Add a product (or more of it). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'product_id' => ['required', 'integer'],
            'quantity' => ['nullable', 'integer', 'min:1', 'max:'.self::MAX_QUANTITY],
        ]);

        $product = Product::active()->find($data['product_id']);
        if (! $product) {
            throw ValidationException::withMessages(['product_id' => 'Produk tidak ditemukan atau sedang tidak dijual.']);
        }

        $item = $request->user()->cartItems()->firstOrNew(['product_id' => $product->id]);
        $this->setQuantity($item, $product, ($item->quantity ?? 0) + ($data['quantity'] ?? 1));

        return $this->cartResponse($request, 201);
    }

    public function update(Request $request, CartItem $cartItem): JsonResponse
    {
        abort_unless($cartItem->user_id === $request->user()->id, 404);
        $data = $request->validate(['quantity' => ['required', 'integer', 'min:1', 'max:'.self::MAX_QUANTITY]]);
        $this->setQuantity($cartItem, $cartItem->product, $data['quantity']);

        return $this->cartResponse($request);
    }

    public function destroy(Request $request, CartItem $cartItem): JsonResponse
    {
        abort_unless($cartItem->user_id === $request->user()->id, 404);
        $cartItem->delete();

        return $this->cartResponse($request);
    }

    public function clear(Request $request): Response
    {
        $request->user()->cartItems()->delete();

        return response()->noContent();
    }

    private function setQuantity(CartItem $item, Product $product, int $quantity): void
    {
        if ($product->stock < 1) {
            throw ValidationException::withMessages(['quantity' => "Stok {$product->name} sedang kosong."]);
        }
        if ($quantity > $product->stock) {
            throw ValidationException::withMessages(['quantity' => "Stok {$product->name} tersisa {$product->stock} {$product->unit}."]);
        }

        $item->quantity = min($quantity, self::MAX_QUANTITY);
        $item->save();
    }

    private function cartResponse(Request $request, int $status = 200): JsonResponse
    {
        $items = $request->user()->cartItems()->with('product.category')->orderBy('id')->get();

        return response()->json([
            'data' => CartItemResource::collection($items),
            'meta' => [
                'items_count' => $items->sum('quantity'),
                'subtotal' => $items->sum(fn ($i) => $i->product->price * $i->quantity),
                'requires_prescription' => $items->contains(fn ($i) => $i->product->requires_prescription),
            ],
        ], $status);
    }
}
