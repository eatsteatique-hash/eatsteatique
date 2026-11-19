<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOrderRequest;
use App\Http\Resources\MenuCategoryResource;
use App\Http\Resources\PublicAnnouncementResource;
use App\Http\Resources\PublicOrderResource;
use App\Models\Addon;
use App\Models\Announcement;
use App\Models\Category;
use App\Models\Order;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;

class PublicController extends Controller
{
    public function menu()
    {
        $rows = Category::where('is_active', 1)->with(['products' => fn ($q) => $q->where('is_available', 1)->whereHas('variants', fn ($v) => $v->where('is_available', 1))->with(['variants' => fn ($v) => $v->where('is_available', 1)->with('size')->orderBy('id')])->orderBy('sort_order'), 'addons' => fn ($q) => $q->where('is_active', 1)])->orderBy('display_order')->get();

        return MenuCategoryResource::collection($rows)->additional(['success' => true]);
    }

    public function announcements()
    {
        $rows = Announcement::where('is_published', 1)->where(fn ($q) => $q->whereNull('published_at')->orWhere('published_at', '<=', now()))->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->orderByDesc('is_pinned')->orderByDesc('created_at')->get();

        return PublicAnnouncementResource::collection($rows);
    }

    public function createOrder(StoreOrderRequest $request)
    {
        $lock = 'coffeeshop-orders-'.now()->format('Ymd');
        $mysql = in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true);
        if ($mysql) {
            $got = DB::selectOne('SELECT GET_LOCK(?, 10) AS acquired', [$lock]);
            if ((int) ($got->acquired ?? 0) !== 1) {
                return response()->json(['message' => 'Order creation is busy. Please retry.'], 503);
            }
        }
        try {
            $order = DB::transaction(function () use ($request) {
                $now = now();
                $prefix = $now->format('Ymd').'-';
                $last = Order::where('order_number', 'like', $prefix.'%')->lockForUpdate()->orderByDesc('order_number')->value('order_number');
                $seq = $last ? (int) substr($last, -4) + 1 : 1;
                if ($seq > 9999) {
                    abort(422, 'Daily order limit reached.');
                }
                do {
                    $pickupCode = (string) random_int(100000, 999999);
                } while (Order::where('pickup_code', $pickupCode)->exists());

                $order = Order::create(['order_number' => $prefix.str_pad((string) $seq, 4, '0', STR_PAD_LEFT), 'pickup_code' => $pickupCode, 'customer_name' => $request->customer_name, 'customer_phone' => $request->customer_phone, 'order_type' => $request->order_type, 'notes' => $request->notes, 'status' => 'pending', 'qr_token' => bin2hex(random_bytes(32)), 'qr_expires_at' => $now->copy()->addMinutes((int) config('app.qr_expiry_minutes', 120)), 'subtotal' => '0.00', 'discount_amount' => '0.00', 'total' => '0.00']);
                $subtotal = 0;
                foreach ($request->items as $line) {
                    $variant = ProductVariant::with(['product.category', 'size'])->whereKey($line['variant_id'])->first();
                    if (! $variant || ! $variant->is_available || ! $variant->product->is_available || ! $variant->product->category->is_active) {
                        abort(422, 'One or more selected items are unavailable.');
                    }
                    $quantity = (int) $line['quantity'];
                    $base = self::cents($variant->price) * $quantity;
                    $addonTotal = 0;
                    $item = $order->items()->create(['variant_id' => $variant->id, 'product_name' => $variant->product->name, 'size_label' => $variant->size->name, 'temperature' => $variant->temperature, 'quantity' => $quantity, 'unit_price' => $variant->price, 'line_total' => '0.00', 'notes' => $line['notes'] ?? null]);
                    foreach ($line['addons'] ?? [] as $choice) {
                        $addon = Addon::whereKey($choice['addon_id'])->where('is_active', 1)->whereHas('categories', fn ($q) => $q->where('categories.id', $variant->product->category_id))->first();
                        if (! $addon) {
                            abort(422, 'An add-on is unavailable for one or more selected items.');
                        } $n = (int) $choice['quantity'];
                        $addonTotal += self::cents($addon->price) * $n;
                        $item->addons()->create(['addon_id' => $addon->id, 'addon_name' => $addon->name, 'price' => $addon->price, 'quantity' => $n]);
                    }
                    $lineTotal = $base + $addonTotal;
                    $item->update(['line_total' => self::money($lineTotal)]);
                    $subtotal += $lineTotal;
                }
                $order->update(['subtotal' => self::money($subtotal), 'total' => self::money($subtotal)]);

                return $order->load('items.addons');
            });

            return (new PublicOrderResource($order))->response()->setStatusCode(201);
        } finally {
            if ($mysql) {
                DB::select('SELECT RELEASE_LOCK(?)', [$lock]);
            }
        }
    }

    public function showOrder(string $token)
    {
        $order = Order::with('items.addons')->where('qr_token', $token)->firstOrFail();

        return new PublicOrderResource($order);
    }

    public function cancelOrder(string $token)
    {
        $changed = Order::where('qr_token', $token)->where('status', 'pending')->update(['status' => 'cancelled', 'updated_at' => now()]);
        if (! $changed) {
            return response()->json(['message' => 'Only pending orders can be cancelled.'], 409);
        }

        return response()->json(['message' => 'Order cancelled.']);
    }

    private static function cents(string $amount): int
    {
        [$whole,$fraction] = array_pad(explode('.', (string) $amount, 2), 2, '0');

        return ((int) $whole * 100) + (int) str_pad(substr($fraction, 0, 2), 2, '0');
    }

    private static function money(int $cents): string
    {
        return intdiv($cents, 100).'.'.str_pad((string) ($cents % 100), 2, '0', STR_PAD_LEFT);
    }
}
