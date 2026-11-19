<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:80', 'unique:categories,name'],
            'slug' => ['required', 'string', 'max:80', 'alpha_dash', 'unique:categories,slug'],
            'product_type' => ['required', 'in:drink,food'],
            'description' => ['nullable', 'string', 'max:255'],
            'display_order' => ['sometimes', 'integer'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
