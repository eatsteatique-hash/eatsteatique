<?php

namespace App\Http\Requests;

use App\Models\Category;
use App\Models\Size;
use Illuminate\Validation\Validator;

final class ProductVariantRules
{
    public static function validate(Validator $validator, mixed $variants, int $categoryId): void
    {
        if (! is_array($variants) || $validator->errors()->isNotEmpty()) {
            return;
        }
        $category = Category::find($categoryId);
        $seen = [];
        foreach ($variants as $index => $variant) {
            if (! is_array($variant) || empty($variant['size_id']) || empty($variant['temperature'])) {
                continue;
            }
            $size = Size::find($variant['size_id']);
            if (! $size) {
                continue;
            }
            $key = $size->id.':'.$variant['temperature'];
            if (isset($seen[$key])) {
                $validator->errors()->add("variants.$index.size_id", 'A size and temperature combination can only appear once.');
            }
            $seen[$key] = true;

            $temperature = $variant['temperature'];
            $expected = match ($size->code) {
                'HOT12' => 'hot', 'ICED16' => 'iced', default => 'none'
            };
            if (($category?->product_type === 'food' && $temperature !== 'none') || $temperature !== $expected) {
                $validator->errors()->add("variants.$index.temperature", 'Choose none for food and S/M/L sizes; 12 oz uses hot and 16 oz uses iced.');
            }
        }
    }
}
