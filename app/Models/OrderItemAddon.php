<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderItemAddon extends Model
{
    public $timestamps = false;

    protected $fillable = ['order_item_id', 'addon_id', 'addon_name', 'price', 'quantity'];

    protected $hidden = ['id', 'order_item_id', 'addon_id'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2'];
    }

    public function item()
    {
        return $this->belongsTo(OrderItem::class, 'order_item_id');
    }

    public function addon()
    {
        return $this->belongsTo(Addon::class);
    }
}
