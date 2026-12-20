<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\InventoryDashboardRequest;
use App\Http\Resources\InventoryItemResource;
use App\Http\Resources\InventoryMovementResource;
use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\InventoryStore;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

class InventoryDashboardController extends Controller
{
    public function __invoke(InventoryDashboardRequest $request)
    {
        $filters = $request->validated();
        $month = $filters['month'] ?? now()->format('Y-m');
        $monthStart = CarbonImmutable::createFromFormat('!Y-m', $month)->startOfMonth();
        $monthEnd = $monthStart->endOfMonth();
        $weekStart = CarbonImmutable::parse($filters['week_start'] ?? now()->startOfWeek()->toDateString())->startOfDay();
        $weekEnd = $weekStart->addDays(6)->endOfDay();
        $selectedItemId = $filters['item_id'] ?? null;
        $items = InventoryItem::query()->where('is_active', true)->with('store')->get();
        $selectedItem = $selectedItemId ? $items->firstWhere('id', (int) $selectedItemId) : null;
        if (! $selectedItem) $selectedItemId = null;
        $activeStores = InventoryStore::where('is_active', true)->count();
        $outCount = 0;
        $lowCount = 0;
        $noCostCount = 0;
        $noReorderCount = 0;
        $stockValue = '0.00';
        $storeStats = [];

        foreach (InventoryStore::orderBy('sort_order')->orderBy('name')->get() as $store) {
            $storeStats[$store->id] = [
                'id' => $store->id, 'name' => $store->name, 'is_active' => $store->is_active,
                'item_count' => 0, 'low_count' => 0, 'out_count' => 0, 'estimated_value' => '0.00',
            ];
        }

        foreach ($items as $item) {
            $status = $item->stockStatus();
            $storeStats[$item->store_id]['item_count']++;
            if ($status === 'out') {
                $outCount++;
                $storeStats[$item->store_id]['out_count']++;
            } elseif ($status === 'low') {
                $lowCount++;
                $storeStats[$item->store_id]['low_count']++;
            }
            if (bccomp((string) $item->reorder_level, '0.00', 2) === 0) $noReorderCount++;
            if ($item->unit_cost === null) {
                $noCostCount++;
            } else {
                $value = self::multiplyMoney((string) $item->current_stock, (string) $item->unit_cost);
                $stockValue = bcadd($stockValue, $value, 2);
                $storeStats[$item->store_id]['estimated_value'] = bcadd($storeStats[$item->store_id]['estimated_value'], $value, 2);
            }
        }

        $shopping = $items->filter(fn (InventoryItem $item) => in_array($item->stockStatus(), ['low', 'out'], true))
            ->groupBy('store_id')->map(fn (Collection $rows) => [
                'store_id' => $rows->first()->store_id,
                'store_name' => $rows->first()->store?->name,
                'items' => InventoryItemResource::collection($rows->sortBy('name')->values()),
            ])->values();

        $days = [];
        for ($day = 0; $day < 7; $day++) {
            $date = $weekStart->addDays($day)->toDateString();
            $days[$date] = ['date' => $date, 'stock_in' => '0.00', 'stock_out' => '0.00'];
        }

        InventoryMovement::whereBetween('created_at', [$weekStart, $weekEnd])
            ->when($selectedItemId, fn ($query) => $query->where('item_id', $selectedItemId))
            ->orderBy('created_at')->chunk(500, function ($movements) use (&$days, $selectedItemId) {
                foreach ($movements as $movement) {
                    $date = $movement->created_at->toDateString();
                    if (! isset($days[$date])) continue;
                    $quantity = (string) $movement->quantity;
                    $comparison = bccomp($quantity, '0.00', 2);
                    if ($comparison > 0) $days[$date]['stock_in'] = bcadd($days[$date]['stock_in'], $selectedItemId ? $quantity : '1.00', 2);
                    if ($comparison < 0) $days[$date]['stock_out'] = bcadd($days[$date]['stock_out'], $selectedItemId ? bcsub('0', $quantity, 2) : '1.00', 2);
                }
            });

        $recent = InventoryMovement::with(['item.store', 'user'])
            ->whereBetween('created_at', [$monthStart->startOfDay(), $monthEnd->endOfDay()])
            ->orderByDesc('created_at')->orderByDesc('id')->limit(10)->get();

        return response()->json(['data' => [
            'summary' => [
                'active_items' => $items->count(),
                'stores' => $activeStores,
                'out_of_stock' => $outCount,
                'low_stock' => $lowCount,
                'estimated_stock_value' => $stockValue,
                'items_without_cost' => $noCostCount,
                'items_without_reorder_level' => $noReorderCount,
            ],
            'stores' => array_values($storeStats),
            'shopping_list' => $shopping,
            'recent_activity' => InventoryMovementResource::collection($recent),
            'activity' => array_values($days),
            'activity_month' => $month,
            'activity_week_start' => $weekStart->toDateString(),
            'activity_mode' => $selectedItem ? 'quantity' : 'movement_count',
            'activity_unit' => $selectedItem?->unit,
            'chart_items' => $items->map(fn (InventoryItem $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'store_name' => $item->store?->name,
                'unit' => $item->unit,
            ])->values(),
        ]]);
    }

    private static function multiplyMoney(string $quantity, string $unitCost): string
    {
        $product = bcmul($quantity, $unitCost, 4);
        $rounded = bcadd($product, '0.0050', 4);

        return bcadd($rounded, '0', 2);
    }
}
