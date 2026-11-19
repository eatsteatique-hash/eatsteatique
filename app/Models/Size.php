<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Size extends Model
{
    public $timestamps = false;

    protected $fillable = ['code', 'name', 'volume_oz', 'sort_order'];

    public function variants()
    {
        return $this->hasMany(ProductVariant::class);
    }
}
