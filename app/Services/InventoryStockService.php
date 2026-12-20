<?php

namespace App\Services;

use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryStockService
{
    public function initial(InventoryItem $item, string $quantity, ?string $unitCost, ?int $userId): ?InventoryMovement
    {
        if (bccomp($quantity, '0.00', 2) <= 0) {
            return null;
        }

        return DB::transaction(function () use ($item, $quantity, $unitCost, $userId) {
            $locked = InventoryItem::whereKey($item->id)->lockForUpdate()->firstOrFail();
            $locked->current_stock = $quantity;
            $locked->save();

            return $locked->movements()->create([
                'user_id' => $userId,
                'type' => 'initial',
                'quantity' => $quantity,
                'stock_after' => $quantity,
                'reason' => null,
                'unit_cost' => $unitCost,
                'note' => null,
            ]);
        });
    }

    public function stockIn(InventoryItem $item, string $quantity, string $reason, ?string $unitCost, ?string $note, ?int $userId): InventoryMovement
    {
        return $this->change($item, 'stock_in', $quantity, $reason, $unitCost, $note, $userId);
    }

    public function stockOut(InventoryItem $item, string $quantity, string $reason, ?string $note, ?int $userId): InventoryMovement
    {
        return $this->change($item, 'stock_out', $quantity, $reason, null, $note, $userId);
    }

    public function adjust(InventoryItem $item, string $actualStock, string $note, ?int $userId): InventoryMovement
    {
        return DB::transaction(function () use ($item, $actualStock, $note, $userId) {
            $locked = InventoryItem::whereKey($item->id)->lockForUpdate()->firstOrFail();
            $actualStock = bcadd($actualStock, '0', 2);
            $delta = bcsub($actualStock, (string) $locked->current_stock, 2);
            $locked->current_stock = $actualStock;
            $locked->save();

            return $locked->movements()->create([
                'user_id' => $userId,
                'type' => 'adjustment',
                'quantity' => $delta,
                'stock_after' => $actualStock,
                'reason' => 'correction',
                'unit_cost' => null,
                'note' => $note,
            ]);
        });
    }

    private function change(InventoryItem $item, string $type, string $quantity, string $reason, ?string $unitCost, ?string $note, ?int $userId): InventoryMovement
    {
        return DB::transaction(function () use ($item, $type, $quantity, $reason, $unitCost, $note, $userId) {
            $locked = InventoryItem::whereKey($item->id)->lockForUpdate()->firstOrFail();
            $quantity = bcadd($quantity, '0', 2);

            if ($type === 'stock_out' && bccomp((string) $locked->current_stock, $quantity, 2) < 0) {
                throw ValidationException::withMessages(['quantity' => ['Stock out quantity exceeds the current stock.']]);
            }

            $signedQuantity = $type === 'stock_out' ? bcsub('0', $quantity, 2) : $quantity;
            $stockAfter = bcadd((string) $locked->current_stock, $signedQuantity, 2);
            if (bccomp($stockAfter, '0.00', 2) < 0) {
                throw ValidationException::withMessages(['quantity' => ['Inventory stock cannot be negative.']]);
            }

            if ($type === 'stock_in' && $unitCost !== null) {
                $locked->unit_cost = bcadd($unitCost, '0', 2);
            }
            $locked->current_stock = $stockAfter;
            $locked->save();

            return $locked->movements()->create([
                'user_id' => $userId,
                'type' => $type,
                'quantity' => $signedQuantity,
                'stock_after' => $stockAfter,
                'reason' => $reason,
                'unit_cost' => $unitCost,
                'note' => $note,
            ]);
        });
    }
}
