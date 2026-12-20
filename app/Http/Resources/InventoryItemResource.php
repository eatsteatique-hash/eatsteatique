<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'store_id' => $this->store_id,
            'store' => $this->whenLoaded('store', fn () => ['id' => $this->store->id, 'name' => $this->store->name, 'is_active' => $this->store->is_active]),
            'name' => $this->name,
            'unit' => $this->unit,
            'current_stock' => (string) $this->current_stock,
            'reorder_level' => (string) $this->reorder_level,
            'unit_cost' => $this->unit_cost === null ? null : (string) $this->unit_cost,
            'status' => $this->stockStatus(),
            'short_by' => bccomp((string) $this->reorder_level, (string) $this->current_stock, 2) > 0
                ? bcsub((string) $this->reorder_level, (string) $this->current_stock, 2)
                : '0.00',
            'notes' => $this->notes,
            'is_active' => $this->is_active,
            'deleted_at' => $this->deleted_at,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'movements' => InventoryMovementResource::collection($this->whenLoaded('movements')),
        ];
    }
}
