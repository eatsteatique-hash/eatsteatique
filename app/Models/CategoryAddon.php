<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\Pivot;

class CategoryAddon extends Pivot
{
    protected $table = 'category_addons';

    public $incrementing = false;

    public $timestamps = false;

    protected $fillable = ['category_id', 'addon_id'];

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function addon()
    {
        return $this->belongsTo(Addon::class);
    }
}
