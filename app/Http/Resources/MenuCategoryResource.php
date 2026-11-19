<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MenuCategoryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'name' => $this->name,
            'slug' => $this->slug,
            'product_type' => $this->product_type,
            'description' => $this->description,
            'products' => $this->products->map(fn ($p) => [
                'name' => $p->name,
                'description' => $p->description,
                'image_url' => $p->image_url,
                'is_featured' => $p->is_featured,
                'variants' => $p->variants->map(fn ($v) => [
                    'id' => $v->id,
                    'size' => ['name' => $v->size->name, 'code' => $v->size->code],
                    'temperature' => $v->temperature,
                    'price' => $v->price,
                ]),
            ]),
            'addons' => $this->addons->map(fn ($a) => [
                'id' => $a->id,
                'name' => $a->name,
                'price' => $a->price,
            ]),
        ];
    }
}
