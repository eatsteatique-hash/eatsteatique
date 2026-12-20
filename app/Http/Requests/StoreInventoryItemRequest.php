<?php

namespace App\Http\Requests;

use App\Models\InventoryItem;
use Illuminate\Foundation\Http\FormRequest;

class StoreInventoryItemRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $this->merge([
            'name' => trim((string) $this->input('name', '')),
            'unit' => trim((string) $this->input('unit', 'pcs')),
        ]);
    }

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'store_id' => ['required', 'integer', 'exists:inventory_stores,id'],
            'name' => ['required', 'string', 'max:150'],
            'unit' => ['required', 'string', 'max:20'],
            'starting_stock' => ['sometimes', 'required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
            'reorder_level' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
            'unit_cost' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:99999999.99'],
            'notes' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            if ($validator->errors()->has('store_id') || $validator->errors()->has('name')) {
                return;
            }

            $existing = InventoryItem::withTrashed()
                ->where('store_id', $this->input('store_id'))
                ->whereRaw('LOWER(name) = LOWER(?)', [$this->input('name')])
                ->first();

            if ($existing) {
                $message = $existing->trashed()
                    ? 'This item is deleted. Restore it before creating another item with this name in this store.'
                    : 'An item with this name already exists in this store.';
                $validator->errors()->add('name', $message);
            }
        });
    }
}
