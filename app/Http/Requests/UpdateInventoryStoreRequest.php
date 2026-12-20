<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use App\Models\InventoryStore;

class UpdateInventoryStoreRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if ($this->exists('name')) {
            $this->merge(['name' => trim((string) $this->input('name'))]);
        }
    }

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $store = $this->route('store');
        $id = is_object($store) ? $store->id : $store;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:100', Rule::unique('inventory_stores', 'name')->ignore($id)],
            'notes' => ['sometimes', 'nullable', 'string', 'max:255'],
            'sort_order' => ['sometimes', 'integer', 'between:-32768,32767'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            if (! $this->exists('name') || $validator->errors()->has('name')) return;
            $store = $this->route('store');
            $id = is_object($store) ? $store->id : $store;
            if (InventoryStore::whereRaw('LOWER(name) = LOWER(?)', [$this->input('name')])->where('id', '!=', $id)->exists()) {
                $validator->errors()->add('name', 'A store with this name already exists. Store names are case-insensitive.');
            }
        });
    }
}
