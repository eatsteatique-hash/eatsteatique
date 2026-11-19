<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    protected $fillable = ['order_number', 'pickup_code', 'customer_name', 'customer_phone', 'order_type', 'status', 'discount_id', 'subtotal', 'discount_amount', 'total', 'notes', 'qr_token', 'qr_expires_at', 'validated_at', 'validated_by'];

    protected $hidden = ['discount_id', 'validated_by'];

    protected function casts(): array
    {
        return ['subtotal' => 'decimal:2', 'discount_amount' => 'decimal:2', 'total' => 'decimal:2', 'qr_expires_at' => 'datetime', 'validated_at' => 'datetime'];
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }

    public function discount()
    {
        return $this->belongsTo(Discount::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    public function validator()
    {
        return $this->belongsTo(User::class, 'validated_by');
    }

    public function scans()
    {
        return $this->hasMany(OrderScan::class);
    }
}
