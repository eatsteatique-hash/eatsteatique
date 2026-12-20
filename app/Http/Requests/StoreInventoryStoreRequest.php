<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use App\Models\InventoryStore;

class StoreInventoryStoreRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $this->merge(['name' => trim((string) $this->input('name', ''))]);
    }

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100', Rule::unique('inventory_stores', 'name')],
            'notes' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['sometimes', 'integer', 'between:-32768,32767'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            if ($validator->errors()->has('name')) return;
            if (InventoryStore::whereRaw('LOWER(name) = LOWER(?)', [$this->input('name')])->exists()) {
                $validator->errors()->add('name', 'A store with this name already exists. Store names are case-insensitive.');
            }
        });
    }
}
