<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PublicMenuCategoryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'name' => $this->name,
            'slug' => $this->slug,
            'product_type' => $this->product_type,
            'description' => $this->description,
            'products' => $this->products->map(fn ($product) => [
                'name' => $product->name,
                'description' => $product->description,
                'image_url' => $product->image_url,
                'is_featured' => $product->is_featured,
                'variants' => $product->variants->map(fn ($variant) => [
                    'size' => ['name' => $variant->size->name, 'code' => $variant->size->code],
                    'temperature' => $variant->temperature,
                    'price' => $variant->price,
                ]),
            ]),
            'addons' => $this->addons->map(fn ($addon) => ['name' => $addon->name, 'price' => $addon->price]),
        ];
    }
}
