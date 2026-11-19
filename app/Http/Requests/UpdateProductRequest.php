<?php

namespace App\Http\Requests;

use App\Rules\AllowedImageHost;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $product = $this->route('product');
        $id = $product?->id;
        $categoryId = (int) $this->input('category_id', $product?->category_id);

        return [
            'category_id' => ['sometimes', 'required', 'exists:categories,id'],
            'name' => ['sometimes', 'required', 'string', 'max:120', Rule::unique('products')->where('category_id', $categoryId)->ignore($id)],
            'description' => ['nullable', 'string'],
            'image_url' => ['nullable', 'url', 'max:255', new AllowedImageHost],
            'is_available' => ['sometimes', 'boolean'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer'],
            'variants' => ['sometimes', 'required', 'array', 'min:1'],
            'variants.*.size_id' => ['required_with:variants', 'exists:sizes,id'],
            'variants.*.temperature' => ['required_with:variants', Rule::in(['none', 'hot', 'iced'])],
            'variants.*.price' => ['required_with:variants', 'numeric', 'gt:0', 'regex:/^\d{1,8}(\.\d{1,2})?$/'],
            'variants.*.is_available' => ['required_with:variants', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return ['name.unique' => 'This product already exists in this category.', 'variants.*.price.gt' => 'Variant prices must be greater than zero.'];
    }

    public function after(): array
    {
        $product = $this->route('product');

        return [function (Validator $validator) use ($product): void {
            ProductVariantRules::validate($validator, $this->input('variants', []), (int) $this->input('category_id', $product?->category_id));
        }];
    }
}
