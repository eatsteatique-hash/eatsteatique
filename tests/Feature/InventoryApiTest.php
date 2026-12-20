<?php

namespace Tests\Feature;

use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\InventoryStore;
use App\Models\User;
use App\Services\InventoryStockService;
use Database\Seeders\InventoryItemsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InventoryApiTest extends TestCase
{
    use RefreshDatabase;

    private function admin(bool $active = true): User
    {
        $admin = User::create([
            'name' => 'Inventory Admin',
            'email' => $active ? 'inventory-admin@example.test' : 'inactive-inventory@example.test',
            'password' => 'test-password',
            'is_active' => $active,
        ]);
        $this->actingAs($admin, 'sanctum');

        return $admin;
    }

    private function store(string $name = 'North Link', bool $active = true): InventoryStore
    {
        return InventoryStore::create(['name' => $name, 'is_active' => $active]);
    }

    private function item(InventoryStore $store, string $name = 'Coffee beans', string $stock = '0.00', string $reorder = '0.00', ?string $cost = null, bool $active = true): InventoryItem
    {
        $item = new InventoryItem([
            'store_id' => $store->id, 'name' => $name, 'unit' => 'kg', 'reorder_level' => $reorder,
            'unit_cost' => $cost, 'is_active' => $active,
        ]);
        $item->current_stock = $stock;
        $item->save();

        return $item;
    }

    public function test_every_inventory_endpoint_requires_an_active_admin(): void
    {
        $store = $this->store();
        $item = $this->item($store);
        $paths = [
            ['GET', '/api/admin/inventory/dashboard'],
            ['GET', '/api/admin/inventory/stores'],
            ['POST', '/api/admin/inventory/stores'],
            ['PATCH', "/api/admin/inventory/stores/{$store->id}"],
            ['DELETE', "/api/admin/inventory/stores/{$store->id}"],
            ['GET', '/api/admin/inventory/items'],
            ['GET', '/api/admin/inventory/items/export'],
            ['POST', '/api/admin/inventory/items'],
            ['GET', "/api/admin/inventory/items/{$item->id}"],
            ['PATCH', "/api/admin/inventory/items/{$item->id}"],
            ['DELETE', "/api/admin/inventory/items/{$item->id}"],
            ['POST', "/api/admin/inventory/items/{$item->id}/restore"],
            ['POST', "/api/admin/inventory/items/{$item->id}/stock-in"],
            ['POST', "/api/admin/inventory/items/{$item->id}/stock-out"],
            ['POST', "/api/admin/inventory/items/{$item->id}/adjust"],
            ['GET', '/api/admin/inventory/movements'],
        ];

        foreach ($paths as [$method, $path]) {
            $this->json($method, $path)->assertUnauthorized();
        }

        $this->admin(false);
        foreach ($paths as [$method, $path]) {
            $this->json($method, $path)->assertUnauthorized();
        }
    }

    public function test_store_names_are_trimmed_unique_case_insensitively_and_items_block_deletion(): void
    {
        $this->admin();
        $created = $this->postJson('/api/admin/inventory/stores', ['name' => '  North Link  '])->assertCreated()->json('data');
        $this->assertSame('North Link', $created['name']);
        $this->postJson('/api/admin/inventory/stores', ['name' => 'north link'])->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->patchJson('/api/admin/inventory/stores/'.$created['id'], ['name' => '  North Link  '])->assertOk();

        $store = InventoryStore::findOrFail($created['id']);
        $item = $this->item($store);
        $item->delete();
        $this->deleteJson('/api/admin/inventory/stores/'.$store->id)
            ->assertUnprocessable()
            ->assertJsonPath('message', 'This store still has inventory items, including deleted items. Deactivate it instead.');
        $this->patchJson('/api/admin/inventory/stores/'.$store->id, ['is_active' => false])->assertOk()->assertJsonPath('data.is_active', false);
    }

    public function test_item_create_duplicate_restore_and_other_store_rules(): void
    {
        $this->admin();
        $firstStore = $this->store();
        $secondStore = $this->store('Bolasan');
        $payload = ['store_id' => $firstStore->id, 'name' => 'Coffee beans', 'unit' => 'kg', 'starting_stock' => '0.00', 'reorder_level' => '1.00'];
        $created = $this->postJson('/api/admin/inventory/items', $payload)->assertCreated()->json('data');
        $this->assertSame('0.00', $created['current_stock']);
        $this->assertDatabaseCount('inventory_movements', 0);
        $this->postJson('/api/admin/inventory/items', [...$payload, 'name' => ' coffee BEANS '])->assertUnprocessable()->assertJsonValidationErrors('name');

        $otherStore = $this->postJson('/api/admin/inventory/items', [...$payload, 'store_id' => $secondStore->id])->assertCreated()->json('data');
        $this->assertNotSame($created['id'], $otherStore['id']);
        $this->deleteJson('/api/admin/inventory/items/'.$created['id'])->assertOk();
        $this->getJson('/api/admin/inventory/items?deleted=1')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Coffee beans');
        $this->postJson('/api/admin/inventory/items', $payload)->assertUnprocessable()->assertJsonPath('errors.name.0', 'This item is deleted. Restore it before creating another item with this name in this store.');
        $this->postJson('/api/admin/inventory/items/'.$created['id'].'/restore')->assertOk()->assertJsonPath('data.deleted_at', null);
    }

    public function test_starting_stock_creates_a_movement_and_item_edits_cannot_change_stock(): void
    {
        $admin = $this->admin();
        $store = $this->store();
        $item = $this->postJson('/api/admin/inventory/items', [
            'store_id' => $store->id, 'name' => 'Milk', 'unit' => 'L', 'starting_stock' => '1.25',
            'reorder_level' => '0.50', 'unit_cost' => '99.90',
        ])->assertCreated()->json('data');
        $this->assertSame('1.25', $item['current_stock']);
        $this->assertDatabaseHas('inventory_movements', ['item_id' => $item['id'], 'user_id' => $admin->id, 'type' => 'initial', 'quantity' => '1.25', 'stock_after' => '1.25']);

        $this->patchJson('/api/admin/inventory/items/'.$item['id'], ['name' => 'Fresh milk', 'current_stock' => '999.00'])->assertOk()->assertJsonPath('data.current_stock', '1.25');
    }

    public function test_stock_changes_are_atomic_signed_and_use_two_decimal_exactness(): void
    {
        $this->admin();
        $store = $this->store();
        $item = $this->item($store, 'Coffee beans', '0.10', '0.00', '12.00');

        $this->postJson("/api/admin/inventory/items/{$item->id}/stock-in", ['quantity' => '0.20', 'reason' => 'purchase', 'unit_cost' => '12.35'])
            ->assertOk()->assertJsonPath('item.current_stock', '0.30');
        $this->assertDatabaseHas('inventory_items', ['id' => $item->id, 'unit_cost' => '12.35']);
        $this->postJson("/api/admin/inventory/items/{$item->id}/stock-out", ['quantity' => '0.10', 'reason' => 'used'])
            ->assertOk()->assertJsonPath('data.quantity', '-0.10')->assertJsonPath('data.stock_after', '0.20');
        $this->postJson("/api/admin/inventory/items/{$item->id}/stock-out", ['quantity' => '0.21', 'reason' => 'waste'])
            ->assertUnprocessable()->assertJsonValidationErrors(['quantity' => 'Stock out quantity exceeds the current stock.']);
        $this->assertDatabaseHas('inventory_items', ['id' => $item->id, 'current_stock' => '0.20']);
        $this->postJson("/api/admin/inventory/items/{$item->id}/adjust", ['actual_stock' => '0.05', 'note' => 'Physical recount'])
            ->assertOk()->assertJsonPath('data.quantity', '-0.15')->assertJsonPath('data.stock_after', '0.05');
        $this->assertDatabaseCount('inventory_movements', 3);
        $this->postJson("/api/admin/inventory/items/{$item->id}/adjust", ['actual_stock' => '0.10'])->assertUnprocessable()->assertJsonValidationErrors('note');
    }

    public function test_status_filter_and_zero_reorder_level_rules(): void
    {
        $this->admin();
        $store = $this->store();
        $this->item($store, 'OK item', '3.00', '0.00');
        $this->item($store, 'Low item', '2.00', '2.00');
        $this->item($store, 'Out item', '0.00', '0.00');

        $this->getJson('/api/admin/inventory/items?status=ok')->assertOk()->assertJsonFragment(['name' => 'OK item', 'status' => 'ok']);
        $this->getJson('/api/admin/inventory/items?status=low')->assertOk()->assertJsonFragment(['name' => 'Low item', 'status' => 'low']);
        $this->getJson('/api/admin/inventory/items?status=out')->assertOk()->assertJsonFragment(['name' => 'Out item', 'status' => 'out']);
    }

    public function test_dashboard_counts_value_shopping_list_store_groups_and_activity(): void
    {
        $admin = $this->admin();
        $store = $this->store();
        $otherStore = $this->store('Market');
        $coffee = $this->item($store, 'Coffee', '2.50', '5.00', '10.00');
        $water = $this->item($store, 'Water', '0.00', '2.00', null);
        $this->item($otherStore, 'Salt', '1.00', '0.00', null, false);
        app(InventoryStockService::class)->stockIn($coffee, '1.00', 'purchase', null, null, $admin->id);
        app(InventoryStockService::class)->stockOut($coffee, '0.50', 'used', null, $admin->id);

        $data = $this->getJson('/api/admin/inventory/dashboard')->assertOk()->json('data');
        $this->assertSame(2, $data['summary']['active_items']);
        $this->assertSame(2, $data['summary']['stores']);
        $this->assertSame(1, $data['summary']['low_stock']);
        $this->assertSame(1, $data['summary']['out_of_stock']);
        $this->assertSame(1, $data['summary']['items_without_cost']);
        $this->assertSame('30.00', $data['summary']['estimated_stock_value']);
        $northLink = collect($data['shopping_list'])->firstWhere('store_id', $store->id);
        $this->assertSame('2.00', $northLink['items'][0]['short_by']);
        $this->assertCount(7, $data['activity']);
        $this->assertSame(now()->startOfWeek()->toDateString(), $data['activity_week_start']);
        $today = collect($data['activity'])->firstWhere('date', now()->toDateString());
        $this->assertSame('1.00', $today['stock_in']);
        $this->assertSame('1.00', $today['stock_out']);
        $this->assertCount(2, $data['recent_activity']);
        $this->assertSame('movement_count', $data['activity_mode']);

        $filtered = $this->getJson('/api/admin/inventory/dashboard?month='.now()->format('Y-m').'&item_id='.$coffee->id)->assertOk()->json('data');
        $todayFiltered = collect($filtered['activity'])->firstWhere('date', now()->toDateString());
        $this->assertSame('quantity', $filtered['activity_mode']);
        $this->assertSame('1.00', $todayFiltered['stock_in']);
        $this->assertSame('0.50', $todayFiltered['stock_out']);
        $this->assertSame($coffee->unit, $filtered['activity_unit']);
        $this->assertCount(7, $filtered['activity']);
        $this->getJson('/api/admin/inventory/dashboard?month=not-a-month')->assertUnprocessable()->assertJsonValidationErrors('month');
        $this->getJson('/api/admin/inventory/dashboard?week_start=not-a-week')->assertUnprocessable()->assertJsonValidationErrors('week_start');
    }

    public function test_movements_filter_by_item_store_type_and_dates(): void
    {
        $admin = $this->admin();
        $store = $this->store();
        $item = $this->item($store);
        app(InventoryStockService::class)->stockIn($item, '2.00', 'purchase', null, 'delivery', $admin->id);
        app(InventoryStockService::class)->stockOut($item, '1.00', 'used', null, $admin->id);

        $this->getJson("/api/admin/inventory/movements?item_id={$item->id}&store_id={$store->id}&type=stock_out&date_from=".now()->toDateString()."&date_to=".now()->toDateString())
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.item_name', 'Coffee beans')->assertJsonPath('data.0.admin_name', $admin->name);
    }

    public function test_item_details_include_only_the_latest_twenty_movements(): void
    {
        $admin = $this->admin();
        $store = $this->store();
        $item = $this->item($store);
        $service = app(InventoryStockService::class);
        for ($index = 1; $index <= 22; $index++) {
            $service->stockIn($item, '1.00', 'purchase', null, 'movement '.$index, $admin->id);
        }

        $this->getJson('/api/admin/inventory/items/'.$item->id)
            ->assertOk()->assertJsonPath('data.current_stock', '22.00')->assertJsonCount(20, 'data.movements')
            ->assertJsonPath('data.movements.0.note', 'movement 22')
            ->assertJsonPath('data.movements.19.note', 'movement 3');
    }

    public function test_csv_uses_current_filters_and_escapes_formula_cells(): void
    {
        $this->admin();
        $store = $this->store();
        $this->item($store, '=SUM(1,1)', '4.00', '1.00', '5.00');

        $response = $this->get('/api/admin/inventory/items/export?store_id='.$store->id.'&status=ok');
        $response->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $this->assertStringContainsString("'=SUM(1,1)", $response->streamedContent());
        $this->assertStringContainsString('North Link', $response->streamedContent());
    }

    public function test_seeder_can_run_twice_without_resetting_existing_stock_or_movements(): void
    {
        $this->admin();
        $this->seed(InventoryItemsSeeder::class);
        $store = InventoryStore::where('name', 'North Link')->firstOrFail();
        $item = InventoryItem::where('store_id', $store->id)->where('name', 'Coffee beans')->firstOrFail();
        $this->assertSame('kg', $item->unit);
        $saltStore = InventoryStore::where('name', 'Market')->firstOrFail();
        $salt = InventoryItem::where('store_id', $saltStore->id)->where('name', 'Salt')->firstOrFail();
        $this->assertSame('g', $salt->unit);
        app(InventoryStockService::class)->stockIn($item, '6.25', 'purchase', '20.00', null, User::first()->id);
        $movementCount = InventoryMovement::count();
        $itemCount = InventoryItem::count();
        $storeCount = InventoryStore::count();

        $item->unit = 'bag';
        $item->save();
        $salt->unit = 'pcs';
        $salt->reorder_level = '2.00';
        $salt->save();
        $this->seed(InventoryItemsSeeder::class);
        $this->assertSame($itemCount, InventoryItem::count());
        $this->assertSame($storeCount, InventoryStore::count());
        $this->assertSame($movementCount, InventoryMovement::count());
        $this->assertDatabaseHas('inventory_items', ['id' => $item->id, 'current_stock' => '6.25', 'unit' => 'bag']);
        $this->assertDatabaseHas('inventory_items', ['id' => $salt->id, 'reorder_level' => '2.00', 'unit' => 'pcs']);
    }
}
