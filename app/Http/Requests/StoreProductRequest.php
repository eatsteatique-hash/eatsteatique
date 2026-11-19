<?php

namespace App\Http\Requests;

use App\Rules\AllowedImageHost;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'category_id' => ['required', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:120', Rule::unique('products')->where('category_id', $this->input('category_id'))],
            'description' => ['nullable', 'string'],
            'image_url' => ['nullable', 'url', 'max:255', new AllowedImageHost],
            'is_available' => ['sometimes', 'boolean'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer'],
            'variants' => ['required', 'array', 'min:1'],
            'variants.*.size_id' => ['required', 'exists:sizes,id'],
            'variants.*.temperature' => ['required', Rule::in(['none', 'hot', 'iced'])],
            'variants.*.price' => ['required', 'numeric', 'gt:0', 'regex:/^\d{1,8}(\.\d{1,2})?$/'],
            'variants.*.is_available' => ['required', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return ['name.unique' => 'This product already exists in this category.', 'variants.*.price.gt' => 'Variant prices must be greater than zero.'];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            ProductVariantRules::validate($validator, $this->input('variants', []), (int) $this->input('category_id'));
        }];
    }
}
