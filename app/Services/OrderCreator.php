<?php

namespace App\Services;

use App\Models\Addon;
use App\Models\Order;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;

class OrderCreator
{
    public function create(array $data, string $source = 'counter'): Order
    {
        $lock = 'coffeeshop-orders-'.now()->format('Ymd');
        $mysql = in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true);
        if ($mysql) {
            $got = DB::selectOne('SELECT GET_LOCK(?, 10) AS acquired', [$lock]);
            if ((int) ($got->acquired ?? 0) !== 1) {
                abort(503, 'Order creation is busy. Please retry.');
            }
        }

        try {
            return DB::transaction(function () use ($data, $source) {
                $now = now();
                $prefix = $now->format('Ymd').'-';
                $last = Order::where('order_number', 'like', $prefix.'%')->lockForUpdate()->orderByDesc('order_number')->value('order_number');
                $sequence = $last ? (int) substr($last, -4) + 1 : 1;
                if ($sequence > 9999) {
                    abort(422, 'Daily order limit reached.');
                }

                $order = Order::create([
                    'order_number' => $prefix.str_pad((string) $sequence, 4, '0', STR_PAD_LEFT),
                    'customer_name' => $data['customer_name'],
                    'customer_phone' => $data['customer_phone'] ?? null,
                    'order_type' => $data['order_type'],
                    'notes' => $data['notes'] ?? null,
                    'source' => $source,
                    'status' => 'pending',
                    'subtotal' => '0.00',
                    'discount_amount' => '0.00',
                    'total' => '0.00',
                ]);

                $subtotal = 0;
                foreach ($data['items'] as $line) {
                    $variant = ProductVariant::with(['product.category', 'size'])->whereKey($line['variant_id'])->first();
                    if (! $variant || ! $variant->is_available || ! $variant->product->is_available || ! $variant->product->category->is_active) {
                        abort(422, 'One or more selected items are unavailable.');
                    }

                    $quantity = (int) $line['quantity'];
                    $lineBase = self::cents($variant->price) * $quantity;
                    $addonTotal = 0;
                    $item = $order->items()->create([
                        'variant_id' => $variant->id,
                        'product_name' => $variant->product->name,
                        'size_label' => $variant->size->name,
                        'temperature' => $variant->temperature,
                        'quantity' => $quantity,
                        'unit_price' => $variant->price,
                        'line_total' => '0.00',
                        'notes' => $line['notes'] ?? null,
                    ]);

                    foreach ($line['addons'] ?? [] as $choice) {
                        $addon = Addon::whereKey($choice['addon_id'])
                            ->where('is_active', 1)
                            ->whereHas('categories', fn ($query) => $query->where('categories.id', $variant->product->category_id))
                            ->first();
                        if (! $addon) {
                            abort(422, 'An add-on is unavailable for one or more selected items.');
                        }

                        $addonQuantity = (int) $choice['quantity'];
                        $addonTotal += self::cents($addon->price) * $addonQuantity;
                        $item->addons()->create([
                            'addon_id' => $addon->id,
                            'addon_name' => $addon->name,
                            'price' => $addon->price,
                            'quantity' => $addonQuantity,
                        ]);
                    }

                    $lineTotal = $lineBase + $addonTotal;
                    $item->update(['line_total' => self::money($lineTotal)]);
                    $subtotal += $lineTotal;
                }

                $order->update(['subtotal' => self::money($subtotal), 'total' => self::money($subtotal)]);

                return $order->load('items.addons');
            });
        } finally {
            if ($mysql) {
                DB::select('SELECT RELEASE_LOCK(?)', [$lock]);
            }
        }
    }

    private static function cents(string $amount): int
    {
        [$whole, $fraction] = array_pad(explode('.', (string) $amount, 2), 2, '0');

        return ((int) $whole * 100) + (int) str_pad(substr($fraction, 0, 2), 2, '0');
    }

    private static function money(int $cents): string
    {
        return intdiv($cents, 100).'.'.str_pad((string) ($cents % 100), 2, '0', STR_PAD_LEFT);
    }
}
