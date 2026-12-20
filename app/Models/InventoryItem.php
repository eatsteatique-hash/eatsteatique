<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class InventoryItem extends Model
{
    use SoftDeletes;

    protected $table = 'inventory_items';

    const DELETED_AT = 'deleted_at';

    protected $fillable = ['store_id', 'name', 'unit', 'reorder_level', 'unit_cost', 'notes', 'is_active'];

    protected function casts(): array
    {
        return [
            'current_stock' => 'decimal:2',
            'reorder_level' => 'decimal:2',
            'unit_cost' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(InventoryStore::class, 'store_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class, 'item_id');
    }

    public function stockStatus(): string
    {
        if (bccomp((string) $this->current_stock, '0.00', 2) === 0) {
            return 'out';
        }

        if (bccomp((string) $this->reorder_level, '0.00', 2) > 0
            && bccomp((string) $this->current_stock, (string) $this->reorder_level, 2) <= 0) {
            return 'low';
        }

        return 'ok';
    }
}
