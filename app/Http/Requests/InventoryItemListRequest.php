<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class InventoryItemListRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'store_id' => ['sometimes', 'integer', 'exists:inventory_stores,id'],
            'status' => ['sometimes', 'nullable', Rule::in(['ok', 'low', 'out'])],
            'search' => ['sometimes', 'nullable', 'string', 'max:150'],
            'deleted' => ['sometimes', 'boolean'],
            'sort' => ['sometimes', Rule::in(['name', 'stock'])],
            'direction' => ['sometimes', Rule::in(['asc', 'desc'])],
            'per_page' => ['sometimes', 'integer', 'between:1,100'],
            'page' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
