<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryMovementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'item_id' => $this->item_id,
            'item_name' => $this->item?->name,
            'item_unit' => $this->item?->unit,
            'store_id' => $this->item?->store_id,
            'store_name' => $this->item?->store?->name,
            'user_id' => $this->user_id,
            'admin_name' => $this->user?->name ?? 'Former admin',
            'type' => $this->type,
            'quantity' => (string) $this->quantity,
            'stock_after' => (string) $this->stock_after,
            'reason' => $this->reason,
            'unit_cost' => $this->unit_cost === null ? null : (string) $this->unit_cost,
            'note' => $this->note,
            'created_at' => $this->created_at,
        ];
    }
}
