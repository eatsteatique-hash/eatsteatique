<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateVariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $route = $this->route('variant');
        $id = $route->id ?? $route;

        return [
            'size_id' => ['sometimes', 'exists:sizes,id'],
            'temperature' => ['sometimes', 'in:none,hot,iced'],
            'price' => ['sometimes', 'numeric', 'min:0', 'max:99999999.99'],
            'sku' => ['nullable', 'string', 'max:40', 'unique:product_variants,sku,'.$id],
            'is_available' => ['sometimes', 'boolean'],
        ];
    }
}
