<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\InventoryItemListRequest;
use App\Http\Requests\InventoryStockAdjustRequest;
use App\Http\Requests\InventoryStockInRequest;
use App\Http\Requests\InventoryStockOutRequest;
use App\Http\Requests\StoreInventoryItemRequest;
use App\Http\Requests\UpdateInventoryItemRequest;
use App\Http\Resources\InventoryItemResource;
use App\Http\Resources\InventoryMovementResource;
use App\Models\InventoryItem;
use App\Models\InventoryStore;
use App\Services\InventoryStockService;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class InventoryItemController extends Controller
{
    public function index(InventoryItemListRequest $request)
    {
        $filters = $request->validated();
        $query = InventoryItem::query()->with('store');

        if (! empty($filters['deleted'])) {
            $query->onlyTrashed();
        }
        if (! empty($filters['store_id'])) {
            $query->where('store_id', $filters['store_id']);
        }
        if (! empty($filters['search'])) {
            $search = trim($filters['search']);
            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')->orWhere('notes', 'like', '%'.$search.'%'));
        }
        if (! empty($filters['status'])) {
            match ($filters['status']) {
                'out' => $query->where('current_stock', '0.00'),
                'low' => $query->where('current_stock', '>', 0)->where('reorder_level', '>', 0)->whereColumn('current_stock', '<=', 'reorder_level'),
                'ok' => $query->where('current_stock', '>', 0)->where(fn ($q) => $q->where('reorder_level', '0.00')->orWhereColumn('current_stock', '>', 'reorder_level')),
            };
        }

        $sort = $filters['sort'] ?? 'name';
        $direction = $filters['direction'] ?? 'asc';
        $query->orderBy($sort === 'stock' ? 'current_stock' : 'name', $direction)->orderBy('name');

        return InventoryItemResource::collection($query->paginate($filters['per_page'] ?? 25));
    }

    public function show(InventoryItem $item)
    {
        $item->load('store');
        $item->setRelation('movements', $item->movements()->with('user')->latest('created_at')->latest('id')->limit(20)->get());

        return response()->json(['data' => new InventoryItemResource($item)]);
    }

    public function store(StoreInventoryItemRequest $request, InventoryStockService $stockService)
    {
        $data = $request->validated();
        $startingStock = bcadd((string) ($data['starting_stock'] ?? '0'), '0', 2);
        unset($data['starting_stock']);

        $store = InventoryStore::findOrFail($data['store_id']);
        if (! $store->is_active) {
            return response()->json(['message' => 'Choose an active store.'], 422);
        }

        $item = DB::transaction(function () use ($data, $startingStock, $request, $stockService) {
            $item = new InventoryItem;
            $item->fill($data);
            $item->current_stock = '0.00';
            $item->save();
            $stockService->initial($item, $startingStock, $item->unit_cost === null ? null : (string) $item->unit_cost, $request->user()->id);

            return $item->fresh('store');
        });

        return response()->json(['data' => new InventoryItemResource($item)], 201);
    }

    public function update(UpdateInventoryItemRequest $request, InventoryItem $item)
    {
        $data = $request->validated();
        $targetStoreId = $data['store_id'] ?? $item->store_id;
        $store = InventoryStore::findOrFail($targetStoreId);
        if (! $store->is_active && (int) $targetStoreId !== (int) $item->store_id) {
            return response()->json(['message' => 'Choose an active store when moving an item.'], 422);
        }

        // current_stock is deliberately excluded from the edit request and is changed only by InventoryStockService.
        $item->update($data);

        return response()->json(['data' => new InventoryItemResource($item->fresh('store'))]);
    }

    public function destroy(InventoryItem $item)
    {
        $item->delete();

        return response()->json(['message' => 'Inventory item deleted. Its movement history has been kept.']);
    }

    public function restore(string $item)
    {
        $item = InventoryItem::withTrashed()->findOrFail($item);
        if (! $item->trashed()) {
            return response()->json(['message' => 'This inventory item is already active.'], 422);
        }

        $item->restore();

        return response()->json(['data' => new InventoryItemResource($item->fresh('store')), 'message' => 'Inventory item restored.']);
    }

    public function stockIn(InventoryStockInRequest $request, InventoryItem $item, InventoryStockService $service)
    {
        $data = $request->validated();
        $movement = $service->stockIn($item, (string) $data['quantity'], $data['reason'], isset($data['unit_cost']) ? (string) $data['unit_cost'] : null, $data['note'] ?? null, $request->user()->id);

        return $this->movementResponse($movement, 'Stock added.');
    }

    public function stockOut(InventoryStockOutRequest $request, InventoryItem $item, InventoryStockService $service)
    {
        $data = $request->validated();
        $movement = $service->stockOut($item, (string) $data['quantity'], $data['reason'], $data['note'] ?? null, $request->user()->id);

        return $this->movementResponse($movement, 'Stock removed.');
    }

    public function adjust(InventoryStockAdjustRequest $request, InventoryItem $item, InventoryStockService $service)
    {
        $data = $request->validated();
        $movement = $service->adjust($item, (string) $data['actual_stock'], $data['note'], $request->user()->id);

        return $this->movementResponse($movement, 'Stock count adjusted.');
    }

    public function export(InventoryItemListRequest $request): StreamedResponse
    {
        $filters = $request->validated();
        $query = InventoryItem::query()->with('store');
        $this->applyFilters($query, $filters);
        $sort = $filters['sort'] ?? 'name';
        $query->orderBy($sort === 'stock' ? 'current_stock' : 'name', $filters['direction'] ?? 'asc')->orderBy('name');

        return response()->streamDownload(function () use ($query) {
            $output = fopen('php://output', 'w');
            fputcsv($output, ['Store', 'Item', 'Unit', 'Stock', 'Reorder level', 'Status', 'Unit cost']);
            $query->chunk(500, function ($items) use ($output) {
                foreach ($items as $item) {
                    fputcsv($output, array_map(self::safeCsvCell(...), [
                        $item->store?->name ?? '', $item->name, $item->unit, (string) $item->current_stock,
                        (string) $item->reorder_level, $item->stockStatus(), $item->unit_cost === null ? '' : (string) $item->unit_cost,
                    ]));
                }
            });
            fclose($output);
        }, 'inventory-items.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function applyFilters($query, array $filters): void
    {
        if (! empty($filters['deleted'])) $query->onlyTrashed();
        if (! empty($filters['store_id'])) $query->where('store_id', $filters['store_id']);
        if (! empty($filters['search'])) {
            $search = trim($filters['search']);
            $query->where(fn ($q) => $q->where('name', 'like', '%'.$search.'%')->orWhere('notes', 'like', '%'.$search.'%'));
        }
        if (! empty($filters['status'])) {
            match ($filters['status']) {
                'out' => $query->where('current_stock', '0.00'),
                'low' => $query->where('current_stock', '>', 0)->where('reorder_level', '>', 0)->whereColumn('current_stock', '<=', 'reorder_level'),
                'ok' => $query->where('current_stock', '>', 0)->where(fn ($q) => $q->where('reorder_level', '0.00')->orWhereColumn('current_stock', '>', 'reorder_level')),
            };
        }
    }

    private function movementResponse($movement, string $message)
    {
        $movement->load('item.store', 'user');

        return response()->json([
            'data' => new InventoryMovementResource($movement),
            'item' => new InventoryItemResource($movement->item->fresh('store')),
            'message' => $message,
        ]);
    }

    private static function safeCsvCell(string $value): string
    {
        return preg_match('/^\s*[=+\-@]/u', $value) ? "'".$value : $value;
    }
}
