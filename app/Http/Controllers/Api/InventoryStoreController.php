<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreInventoryStoreRequest;
use App\Http\Requests\UpdateInventoryStoreRequest;
use App\Http\Resources\InventoryStoreResource;
use App\Models\InventoryStore;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InventoryStoreController extends Controller
{
    public function index()
    {
        $stores = InventoryStore::withCount(['items' => fn ($query) => $query->where('is_active', true)])
            ->orderBy('sort_order')->orderBy('name')->get();

        return InventoryStoreResource::collection($stores);
    }

    public function store(StoreInventoryStoreRequest $request)
    {
        $store = InventoryStore::create($request->validated());

        return response()->json(['data' => new InventoryStoreResource($store)], 201);
    }

    public function update(UpdateInventoryStoreRequest $request, InventoryStore $store)
    {
        $store->update($request->validated());

        return response()->json(['data' => new InventoryStoreResource($store->loadCount(['items' => fn ($query) => $query->where('is_active', true)]))]);
    }

    public function destroy(InventoryStore $store)
    {
        $hasItems = DB::table('inventory_items')->where('store_id', $store->id)->exists();
        if ($hasItems) {
            return response()->json(['message' => 'This store still has inventory items, including deleted items. Deactivate it instead.'], 422);
        }

        $store->delete();

        return response()->json(['message' => 'Inventory store deleted.']);
    }
}
