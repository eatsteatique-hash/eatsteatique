<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['order_id', 'variant_id', 'product_name', 'size_label', 'temperature', 'quantity', 'unit_price', 'line_total', 'notes'];

    protected $hidden = ['id', 'order_id', 'variant_id'];

    protected function casts(): array
    {
        return ['unit_price' => 'decimal:2', 'line_total' => 'decimal:2'];
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function variant()
    {
        return $this->belongsTo(ProductVariant::class);
    }

    public function addons()
    {
        return $this->hasMany(OrderItemAddon::class);
    }
}
