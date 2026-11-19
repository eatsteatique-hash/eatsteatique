<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['order_id', 'method', 'amount', 'amount_tendered', 'change_given', 'reference_no', 'status', 'paid_at'];

    protected $hidden = ['id', 'order_id'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'amount_tendered' => 'decimal:2', 'change_given' => 'decimal:2', 'paid_at' => 'datetime'];
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
