<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreVariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'size_id' => ['required', 'exists:sizes,id'],
            'temperature' => ['required', 'in:none,hot,iced'],
            'price' => ['required', 'numeric', 'min:0', 'max:99999999.99'],
            'sku' => ['nullable', 'string', 'max:40', 'unique:product_variants,sku'],
            'is_available' => ['sometimes', 'boolean'],
        ];
    }
}
