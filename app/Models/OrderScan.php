<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderScan extends Model
{
    public const CREATED_AT = 'scanned_at';

    public const UPDATED_AT = null;

    protected $fillable = ['order_id', 'scanned_token', 'scanned_by', 'result'];

    protected $hidden = ['id', 'order_id', 'scanned_by'];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function admin()
    {
        return $this->belongsTo(User::class, 'scanned_by');
    }
}
