<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ApplyDiscountRequest;
use App\Http\Requests\StorePaymentRequest;
use App\Http\Requests\StoreOrderRequest;
use App\Http\Requests\UpdateOrderStatusRequest;
use App\Models\Discount;
use App\Models\Order;
use App\Models\Payment;
use App\Services\OrderCreator;
use Illuminate\Http\Request;

class AdminOrderController extends Controller
{
    private function full(Order $o): array
    {
        return [
            'id' => $o->id,
            'order_number' => $o->order_number,
            'customer_name' => $o->customer_name,
            'customer_phone' => $o->customer_phone,
            'order_type' => $o->order_type,
            'source' => $o->source,
            'status' => $o->status,
            'notes' => $o->notes,
            'validated_at' => $o->validated_at,
            'items' => $o->items->map(fn ($i) => [
                'product_name' => $i->product_name,
                'size_label' => $i->size_label,
                'temperature' => $i->temperature,
                'quantity' => $i->quantity,
                'unit_price' => $i->unit_price,
                'line_total' => $i->line_total,
                'notes' => $i->notes,
                'addons' => $i->addons->map(fn ($a) => [
                    'addon_name' => $a->addon_name,
                    'price' => $a->price,
                    'quantity' => $a->quantity,
                ]),
            ]),
            'subtotal' => $o->subtotal,
            'discount_amount' => $o->discount_amount,
            'total' => $o->total,
            'created_at' => $o->created_at,
        ];
    }

    public function createCounterOrder(StoreOrderRequest $request, OrderCreator $orderCreator)
    {
        $order = $orderCreator->create($request->validated(), 'counter');

        return response()->json(['data' => $this->full($order)], 201);
    }

    public function validateOrder(Request $r, Order $order)
    {
        $now = now();
        $updated = Order::whereKey($order->id)->where('status', 'pending')->whereNull('validated_at')->update(['status' => 'validated', 'validated_at' => $now, 'validated_by' => $r->user()->id, 'updated_at' => $now]);
        $order->refresh()->load('items.addons');
        if ($updated === 1) {
            return response()->json(['data' => $this->full($order)]);
        }

        $reason = in_array($order->status, ['cancelled', 'expired'], true) ? $order->status : 'already_validated';

        return response()->json(['message' => 'Order could not be validated.', 'reason' => $reason, 'order' => $this->full($order)], 409);
    }

    public function index(Request $r)
    {
        $q = Order::query();
        if ($r->filled('status')) {
            $q->where('status', $r->query('status'));
        } elseif ($r->boolean('history')) {
            $q->whereIn('status', ['completed', 'cancelled']);
        } elseif (! $r->boolean('all')) {
            $q->whereNotIn('status', ['completed', 'cancelled']);
        }
        if ($r->filled('date')) {
            $q->whereDate('created_at', $r->query('date'));
        }
        if ($r->filled('search')) {
            $search = $r->query('search');
            $q->where(fn ($query) => $query
                ->where('order_number', 'like', '%'.$search.'%')
                ->orWhere('customer_name', 'like', '%'.$search.'%'));
        }

        $perPage = min(max($r->integer('per_page', 20), 1), 100);

        return response()->json($q->orderByDesc('created_at')->paginate($perPage)->through(fn ($order) => [
            'id' => $order->id,
            'order_number' => $order->order_number,
            'customer_name' => $order->customer_name,
            'source' => $order->source,
            'status' => $order->status,
            'total' => $order->total,
            'created_at' => $order->created_at,
        ]));
    }

    public function show(Order $order)
    {
        return response()->json(['data' => $this->full($order->load('items.addons'))]);
    }

    public function status(UpdateOrderStatusRequest $r, Order $order)
    {
        $next = $r->status;
        $allowed = ['validated' => ['preparing', 'cancelled'], 'preparing' => ['ready', 'cancelled'], 'ready' => ['completed']];
        if ($order->status === 'pending' && $next === 'cancelled') {
        } elseif (! in_array($next, $allowed[$order->status] ?? [], true)) {
            return response()->json(['message' => 'Invalid order status transition.'], 422);
        }

        $order->update(['status' => $next]);

        return $this->show($order);
    }

    public function discount(ApplyDiscountRequest $r, Order $order)
    {
        if (in_array($order->status, ['completed', 'cancelled', 'expired'], true)) {
            return response()->json(['message' => 'Discount cannot be changed for a terminal order.'], 409);
        }

        $discount = $r->discount_id ? Discount::where('is_active', 1)->whereKey($r->discount_id)->where(fn ($q) => $q->whereNull('valid_from')->orWhere('valid_from', '<=', today()))->where(fn ($q) => $q->whereNull('valid_until')->orWhere('valid_until', '>=', today()))->first() : null;
        if ($r->discount_id && ! $discount) {
            return response()->json(['message' => 'Discount is unavailable.'], 422);
        }

        $sub = self::cents($order->subtotal);
        $off = 0;
        if ($discount) {
            $v = self::cents((string) $discount->value);
            $off = $discount->type === 'percent' ? (int) bcdiv(bcmul((string) $sub, (string) $v, 0), '10000', 0) : min($sub, $v);
            $off = min($off, $sub);
        }

        $order->update(['discount_id' => $discount?->id, 'discount_amount' => self::money($off), 'total' => self::money($sub - $off)]);

        return $this->show($order);
    }

    public function payment(StorePaymentRequest $r, Order $order)
    {
        if (in_array($order->status, ['completed', 'cancelled', 'expired'], true)) {
            return response()->json(['message' => 'Payment cannot be recorded for this order.'], 409);
        }

        $p = Payment::create(['order_id' => $order->id, 'method' => $r->method, 'amount' => $r->amount, 'reference_no' => $r->reference_no, 'amount_tendered' => $r->amount_tendered, 'change_given' => $r->change_given, 'status' => 'paid', 'paid_at' => now()]);

        return response()->json(['data' => ['method' => $p->method, 'amount' => $p->amount, 'reference_no' => $p->reference_no, 'paid_at' => $p->paid_at], 'order' => $this->full($order)], 201);
    }

    private static function cents(string $m): int
    {
        [$a, $b] = array_pad(explode('.', (string) $m, 2), 2, '0');

        return (int) $a * 100 + (int) str_pad(substr($b, 0, 2), 2, '0');
    }

    private static function money(int $c): string
    {
        return intdiv($c, 100).'.'.str_pad((string) ($c % 100), 2, '0', STR_PAD_LEFT);
    }
}
