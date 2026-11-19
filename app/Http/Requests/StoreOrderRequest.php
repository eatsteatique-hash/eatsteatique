<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'customer_name' => ['required', 'string', 'max:100'],
            'customer_phone' => ['nullable', 'string', 'max:20', 'regex:/^(?:\+63|0)9\d{9}$/'],
            'order_type' => ['required', 'in:dine_in,takeout'],
            'notes' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:20'],
            'items.*.notes' => ['nullable', 'string', 'max:255'],
            'items.*.addons' => ['sometimes', 'array', 'max:10'],
            'items.*.addons.*.addon_id' => ['required', 'integer', 'exists:addons,id'],
            'items.*.addons.*.quantity' => ['required', 'integer', 'min:1'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($v) {
            $items = $this->input('items', []);
            if (! is_array($items)) {
                return;
            }

            foreach ($items as $i => $item) {
                if (! is_array($item)) {
                    continue;
                }

                foreach (($item['addons'] ?? []) as $j => $addon) {
                    if (is_array($addon) && isset($addon['quantity'], $item['quantity']) && (int) $addon['quantity'] > (int) $item['quantity']) {
                        $v->errors()->add("items.$i.addons.$j.quantity", 'Addon quantity cannot exceed item quantity.');
                    }
                }
            }
        });
    }
}
