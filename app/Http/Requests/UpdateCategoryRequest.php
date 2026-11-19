<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $route = $this->route('category');
        $id = $route->id ?? $route;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:80', 'unique:categories,name,'.$id],
            'slug' => ['sometimes', 'required', 'string', 'max:80', 'alpha_dash', 'unique:categories,slug,'.$id],
            'product_type' => ['sometimes', 'in:drink,food'],
            'description' => ['nullable', 'string', 'max:255'],
            'display_order' => ['sometimes', 'integer'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
