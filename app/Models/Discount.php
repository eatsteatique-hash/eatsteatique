<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Discount extends Model
{
    public $timestamps = false;

    protected $fillable = ['name', 'type', 'value', 'requires_id', 'is_active', 'valid_from', 'valid_until'];

    protected function casts(): array
    {
        return ['value' => 'decimal:2', 'requires_id' => 'boolean', 'is_active' => 'boolean', 'valid_from' => 'date', 'valid_until' => 'date'];
    }

    public function orders()
    {
        return $this->hasMany(Order::class);
    }
}
