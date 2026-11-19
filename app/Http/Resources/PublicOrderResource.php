<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PublicOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'order_number' => $this->order_number,
            'pickup_code' => $this->pickup_code,
            'qr_token' => $this->qr_token,
            'qr_expires_at' => $this->qr_expires_at,
            'status' => $this->status,
            'order_type' => $this->order_type,
            'customer_name' => $this->customer_name,
            'customer_phone' => $this->customer_phone,
            'notes' => $this->notes,
            'items' => $this->items->map(fn ($i) => [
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
            'subtotal' => $this->subtotal,
            'discount_amount' => $this->discount_amount,
            'total' => $this->total,
            'created_at' => $this->created_at,
        ];
    }
}
