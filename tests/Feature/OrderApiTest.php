<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Announcement;
use App\Models\Category;
use App\Models\Discount;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Size;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderApiTest extends TestCase
{
    use RefreshDatabase;

    private function menu(): array
    {
        $category = Category::create(['name' => 'Coffee', 'slug' => 'coffee', 'product_type' => 'drink']);
        $size = Size::create(['code' => 'M', 'name' => 'Medium', 'sort_order' => 1]);
        $product = Product::create(['category_id' => $category->id, 'name' => 'Latte']);
        $variant = ProductVariant::create(['product_id' => $product->id, 'size_id' => $size->id, 'temperature' => 'iced', 'price' => '89.00']);
        $addon = Addon::create(['name' => 'Shot', 'price' => '30.00']);
        $category->addons()->attach($addon->id);

        return [$category, $product, $variant, $addon];
    }

    private function payload(int $variant, ?int $addon = null): array
    {
        return ['customer_name' => 'Test Guest', 'customer_phone' => '09171234567', 'order_type' => 'takeout', 'items' => [['variant_id' => $variant, 'quantity' => 2, 'unit_price' => 0, 'addons' => $addon ? [['addon_id' => $addon, 'quantity' => 1]] : []]]];
    }

    private function submitCounterOrder(array $payload)
    {
        $admin = User::firstOrCreate(
            ['email' => 'counter-entry@example.test'],
            ['name' => 'Counter Staff', 'password' => 'secret', 'is_active' => true],
        );
        $this->actingAs($admin, 'sanctum');

        return $this->postJson('/api/admin/counter-orders', $payload);
    }

    public function test_counter_order_uses_database_prices_and_enters_the_pending_queue(): void
    {
        [, , $variant, $addon] = $this->menu();
        $this->travelTo(now()->setDate(2026, 10, 19)->setTime(14, 0));
        $first = $this->submitCounterOrder($this->payload($variant->id, $addon->id))
            ->assertCreated()
            ->assertJsonPath('data.subtotal', '208.00')
            ->assertJsonPath('data.total', '208.00')
            ->assertJsonPath('data.source', 'counter')
            ->assertJsonPath('data.status', 'pending')
            ->json('data');
        $second = $this->submitCounterOrder($this->payload($variant->id))->assertCreated()->json('data');

        $this->assertSame('20261019-0001', $first['order_number']);
        $this->assertSame('20261019-0002', $second['order_number']);
        $this->assertDatabaseHas('order_items', ['product_name' => 'Latte', 'unit_price' => '89.00', 'line_total' => '208.00']);
        $this->assertArrayNotHasKey('qr_token', $first);
        $this->assertArrayNotHasKey('pickup_code', $first);
    }

    public function test_unavailable_variant_and_disallowed_addon_are_rejected(): void
    {
        [$category, , $variant, $addon] = $this->menu();
        $variant->update(['is_available' => false]);
        $this->submitCounterOrder($this->payload($variant->id))->assertUnprocessable();
        $variant->update(['is_available' => true]);
        $category->addons()->detach($addon->id);
        $this->submitCounterOrder($this->payload($variant->id, $addon->id))->assertUnprocessable();
    }

    public function test_admin_queue_and_history_are_separated_and_orders_open_by_id(): void
    {
        [, , $variant] = $this->menu();
        $active = $this->submitCounterOrder($this->payload($variant->id))->assertCreated()->json('data');
        $completed = $this->submitCounterOrder($this->payload($variant->id))->assertCreated()->json('data');
        $cancelled = $this->submitCounterOrder($this->payload($variant->id))->assertCreated()->json('data');
        Order::whereKey($completed['id'])->update(['status' => 'completed']);
        Order::whereKey($cancelled['id'])->update(['status' => 'cancelled']);
        $admin = User::create(['name' => 'Admin', 'email' => 'order-search@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');

        $this->getJson('/api/admin/orders/'.$active['id'])
            ->assertOk()
            ->assertJsonPath('data.order_number', $active['order_number'])
            ->assertJsonPath('data.customer_name', 'Test Guest')
            ->assertJsonPath('data.items.0.product_name', 'Latte');
        $this->getJson('/api/admin/orders')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.order_number', $active['order_number']);
        $this->getJson('/api/admin/orders?history=1')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['status' => 'cancelled'])
            ->assertJsonFragment(['status' => 'completed']);
    }

    public function test_admin_can_accept_pending_orders_once_without_a_code_or_scan(): void
    {
        [, , $variant] = $this->menu();
        $data = $this->submitCounterOrder($this->payload($variant->id))->assertCreated()->json('data');
        $admin = User::create(['name' => 'Admin', 'email' => 'admin@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');

        $this->assertArrayNotHasKey('qr_token', $data);
        $this->assertArrayNotHasKey('pickup_code', $data);
        $this->postJson('/api/admin/orders/'.$data['id'].'/validate')->assertOk()->assertJsonPath('data.status', 'validated');
        $this->postJson('/api/admin/orders/'.$data['id'].'/validate')->assertStatus(409)->assertJsonPath('reason', 'already_validated');
    }

    public function test_status_transitions_only_follow_the_order_flow(): void
    {
        [, , $variant] = $this->menu();
        $data = $this->submitCounterOrder($this->payload($variant->id))->assertCreated()->json('data');
        $admin = User::create(['name' => 'Admin', 'email' => 'admin2@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');

        $this->patchJson("/api/admin/orders/{$data['id']}/status", ['status' => 'ready'])->assertUnprocessable();
        $this->postJson("/api/admin/orders/{$data['id']}/validate")->assertOk();
        $this->patchJson("/api/admin/orders/{$data['id']}/status", ['status' => 'preparing'])->assertOk();
        $this->patchJson("/api/admin/orders/{$data['id']}/status", ['status' => 'ready'])->assertOk();
    }

    public function test_discount_recalculates_and_announcement_visibility_is_time_bounded(): void
    {
        [, , $variant] = $this->menu();
        $data = $this->submitCounterOrder($this->payload($variant->id))->assertCreated()->json('data');
        $admin = User::create(['name' => 'Admin', 'email' => 'admin4@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');
        $discount = Discount::create(['name' => 'Senior Citizen', 'type' => 'percent', 'value' => '20.00', 'requires_id' => true, 'is_active' => true]);
        $this->postJson("/api/admin/orders/{$data['id']}/discount", ['discount_id' => $discount->id])->assertOk()->assertJsonPath('data.discount_amount', '35.60')->assertJsonPath('data.total', '142.40');
        Announcement::create(['title' => 'Visible', 'body' => 'Now visible', 'type' => 'news', 'is_published' => true, 'published_at' => now()->subMinute()]);
        Announcement::create(['title' => 'Future', 'body' => 'Later', 'type' => 'news', 'is_published' => true, 'published_at' => now()->addMinute()]);
        Announcement::create(['title' => 'Draft', 'body' => 'Hidden', 'type' => 'news', 'is_published' => false]);
        $this->getJson('/api/announcements')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Visible');
    }

    public function test_inactive_admin_cannot_access_orders(): void
    {
        $inactive = User::create(['name' => 'Locked', 'email' => 'locked@example.test', 'password' => 'secret', 'is_active' => false]);
        $this->actingAs($inactive, 'sanctum')->getJson('/api/admin/orders')->assertUnauthorized();
    }
}
