<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\InventoryMovementListRequest;
use App\Http\Resources\InventoryMovementResource;
use App\Models\InventoryMovement;

class InventoryMovementController extends Controller
{
    public function index(InventoryMovementListRequest $request)
    {
        $filters = $request->validated();
        $query = InventoryMovement::with(['item.store', 'user']);

        if (! empty($filters['item_id'])) $query->where('item_id', $filters['item_id']);
        if (! empty($filters['store_id'])) {
            $storeId = $filters['store_id'];
            $query->whereHas('item', fn ($item) => $item->where('store_id', $storeId));
        }
        if (! empty($filters['type'])) $query->where('type', $filters['type']);
        if (! empty($filters['date_from'])) $query->whereDate('created_at', '>=', $filters['date_from']);
        if (! empty($filters['date_to'])) $query->whereDate('created_at', '<=', $filters['date_to']);

        $page = $query->orderByDesc('created_at')->orderByDesc('id')->paginate($filters['per_page'] ?? 25);

        return InventoryMovementResource::collection($page);
    }
}
