<?php

namespace App\Http\Requests;

use App\Models\InventoryItem;
use Illuminate\Foundation\Http\FormRequest;

class UpdateInventoryItemRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        foreach (['name', 'unit'] as $field) {
            if ($this->exists($field)) {
                $this->merge([$field => trim((string) $this->input($field))]);
            }
        }
    }

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $item = $this->route('item');
        $id = is_object($item) ? $item->id : $item;
        return [
            'store_id' => ['sometimes', 'required', 'integer', 'exists:inventory_stores,id'],
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'unit' => ['sometimes', 'required', 'string', 'max:20'],
            'reorder_level' => ['sometimes', 'required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
            'unit_cost' => ['sometimes', 'nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:99999999.99'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            if ($validator->errors()->has('store_id') || $validator->errors()->has('name')) {
                return;
            }

            $item = $this->route('item');
            $id = is_object($item) ? $item->id : $item;
            $currentItem = $item instanceof InventoryItem ? $item : InventoryItem::withTrashed()->find($id);
            $storeId = $this->input('store_id', $currentItem?->store_id);
            $name = $this->input('name', $currentItem?->name);
            $existing = InventoryItem::withTrashed()
                ->where('store_id', $storeId)
                ->whereRaw('LOWER(name) = LOWER(?)', [$name])
                ->where('id', '!=', $id)
                ->first();

            if ($existing) {
                $message = $existing->trashed()
                    ? 'A deleted item already uses this name in this store. Restore that item or choose another name.'
                    : 'An item with this name already exists in this store.';
                $validator->errors()->add('name', $message);
            }
        });
    }
}
