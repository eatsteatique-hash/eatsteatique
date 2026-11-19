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

    public function test_order_uses_database_price_and_creates_private_random_token(): void
    {
        [,,$variant,$addon] = $this->menu();
        $this->travelTo(now()->setDate(2026, 10, 19)->setTime(14, 0));
        $first = $this->postJson('/api/orders', $this->payload($variant->id, $addon->id))->assertCreated()->assertJsonPath('data.subtotal', '208.00')->assertJsonPath('data.total', '208.00')->json('data');
        $second = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $this->assertSame('20261019-0001', $first['order_number']);
        $this->assertSame('20261019-0002', $second['order_number']);
        $this->assertMatchesRegularExpression('/^\d{6}$/', $first['pickup_code']);
        $this->assertMatchesRegularExpression('/^\d{6}$/', $second['pickup_code']);
        $this->assertNotSame($first['pickup_code'], $second['pickup_code']);
        $this->assertSame(64, strlen($first['qr_token']));
        $this->assertNotSame($first['qr_token'], $second['qr_token']);
        $this->assertDatabaseHas('order_items', ['product_name' => 'Latte', 'unit_price' => '89.00', 'line_total' => '208.00']);
    }

    public function test_unavailable_variant_and_disallowed_addon_are_rejected(): void
    {
        [$category,,$variant,$addon] = $this->menu();
        $variant->update(['is_available' => false]);
        $this->postJson('/api/orders', $this->payload($variant->id))->assertUnprocessable();
        $variant->update(['is_available' => true]);
        $category->addons()->detach($addon->id);
        $this->postJson('/api/orders', $this->payload($variant->id, $addon->id))->assertUnprocessable();
    }

    public function test_public_lookup_uses_only_qr_token(): void
    {
        [,,$variant] = $this->menu();
        $order = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $this->getJson('/api/orders/'.$order['qr_token'])->assertOk()->assertJsonPath('data.order_number', $order['order_number']);
        $this->getJson('/api/orders/not-a-token')->assertNotFound();
        $this->getJson('/api/orders/1')->assertNotFound();
    }

    public function test_admin_can_find_pickup_code_and_queue_and_history_are_separated(): void
    {
        [,,$variant] = $this->menu();
        $active = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $completed = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $cancelled = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');

        Order::where('qr_token', $completed['qr_token'])->update(['status' => 'completed']);
        Order::where('qr_token', $cancelled['qr_token'])->update(['status' => 'cancelled']);
        $admin = User::create(['name' => 'Admin', 'email' => 'order-search@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');

        $this->getJson('/api/admin/orders/pickup-code/'.$active['pickup_code'])
            ->assertOk()
            ->assertJsonPath('data.order_number', $active['order_number'])
            ->assertJsonPath('data.customer_name', 'Test Guest')
            ->assertJsonPath('data.items.0.product_name', 'Latte');
        $this->getJson('/api/admin/orders/pickup-code/000000')->assertNotFound();
        $this->getJson('/api/admin/orders/pickup-code/not-a-code')->assertUnprocessable();

        $this->getJson('/api/admin/orders?search='.$active['pickup_code'].'&all=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.order_number', $active['order_number'])
            ->assertJsonMissingPath('data.0.customer_name');
        $activeOrder = Order::where('qr_token', $active['qr_token'])->firstOrFail();
        $this->getJson('/api/admin/orders/'.$activeOrder->id)
            ->assertOk()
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

    public function test_admin_validate_is_one_time_and_scan_is_logged_without_full_token(): void
    {
        [,,$variant] = $this->menu();
        $orderData = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $admin = User::create(['name' => 'Admin', 'email' => 'admin@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->postJson('/api/admin/orders/scan', ['token' => $orderData['qr_token']])->assertUnauthorized();
        $this->actingAs($admin, 'sanctum')->postJson('/api/admin/orders/scan', ['token' => $orderData['qr_token']])->assertOk()->assertJsonPath('scan_result', 'valid')->assertJsonPath('can_validate', true);
        $order = Order::where('qr_token', $orderData['qr_token'])->firstOrFail();
        $this->postJson('/api/admin/orders/'.$order->id.'/validate')->assertOk()->assertJsonPath('data.status', 'validated');
        $this->postJson('/api/admin/orders/'.$order->id.'/validate')->assertStatus(409)->assertJsonPath('reason', 'already_validated');
        $this->postJson('/api/admin/orders/scan', ['token' => $orderData['qr_token']])->assertOk()->assertJsonPath('scan_result', 'already_validated');
        $this->assertDatabaseHas('order_scans', ['order_id' => $order->id, 'scanned_token' => substr($orderData['qr_token'], 0, 12), 'result' => 'valid']);
    }

    public function test_status_transitions_only_follow_the_order_flow(): void
    {
        [,,$variant] = $this->menu();
        $data = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $admin = User::create(['name' => 'Admin', 'email' => 'admin2@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');
        $o = Order::where('qr_token', $data['qr_token'])->firstOrFail();
        $this->patchJson("/api/admin/orders/{$o->id}/status", ['status' => 'ready'])->assertUnprocessable();
        $this->postJson("/api/admin/orders/{$o->id}/validate")->assertOk();
        $this->patchJson("/api/admin/orders/{$o->id}/status", ['status' => 'preparing'])->assertOk();
        $this->patchJson("/api/admin/orders/{$o->id}/status", ['status' => 'ready'])->assertOk();
    }

    public function test_expired_and_cancelled_orders_cannot_be_validated_and_unknown_scan_is_logged(): void
    {
        [,,$variant] = $this->menu();
        $data = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $admin = User::create(['name' => 'Admin', 'email' => 'admin3@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');
        $this->postJson('/api/admin/orders/scan', ['token' => 'unknown-token-value'])->assertOk()->assertJsonPath('scan_result', 'not_found');
        $this->assertDatabaseHas('order_scans', ['order_id' => null, 'scanned_token' => 'unknown-toke', 'result' => 'not_found']);
        $order = Order::where('qr_token', $data['qr_token'])->firstOrFail();
        $order->update(['qr_expires_at' => now()->subMinute()]);
        $this->postJson('/api/admin/orders/scan', ['token' => $data['qr_token']])->assertJsonPath('scan_result', 'expired');
        $this->postJson("/api/admin/orders/{$order->id}/validate")->assertStatus(409)->assertJsonPath('reason', 'expired');
        $order->update(['qr_expires_at' => now()->addHour(), 'status' => 'cancelled']);
        $this->postJson('/api/admin/orders/scan', ['token' => $data['qr_token']])->assertJsonPath('scan_result', 'cancelled');
        $this->postJson("/api/admin/orders/{$order->id}/validate")->assertStatus(409)->assertJsonPath('reason', 'cancelled');
    }

    public function test_discount_recalculates_and_announcement_visibility_is_time_bounded(): void
    {
        [,,$variant] = $this->menu();
        $data = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $admin = User::create(['name' => 'Admin', 'email' => 'admin4@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');
        $order = Order::where('qr_token', $data['qr_token'])->firstOrFail();
        $discount = Discount::create(['name' => 'Senior Citizen', 'type' => 'percent', 'value' => '20.00', 'requires_id' => true, 'is_active' => true]);
        $this->postJson("/api/admin/orders/{$order->id}/discount", ['discount_id' => $discount->id])->assertOk()->assertJsonPath('data.discount_amount', '35.60')->assertJsonPath('data.total', '142.40');
        Announcement::create(['title' => 'Visible', 'body' => 'Now visible', 'type' => 'news', 'is_published' => true, 'published_at' => now()->subMinute()]);
        Announcement::create(['title' => 'Future', 'body' => 'Later', 'type' => 'news', 'is_published' => true, 'published_at' => now()->addMinute()]);
        Announcement::create(['title' => 'Draft', 'body' => 'Hidden', 'type' => 'news', 'is_published' => false]);
        $this->getJson('/api/announcements')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Visible');
    }

    public function test_expiry_command_and_inactive_admin_access(): void
    {
        [,,$variant] = $this->menu();
        $data = $this->postJson('/api/orders', $this->payload($variant->id))->assertCreated()->json('data');
        $order = Order::where('qr_token', $data['qr_token'])->firstOrFail();
        $order->update(['qr_expires_at' => now()->subMinute()]);
        $this->artisan('orders:expire')->assertExitCode(0);
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'expired']);
        $inactive = User::create(['name' => 'Locked', 'email' => 'locked@example.test', 'password' => 'secret', 'is_active' => false]);
        $this->actingAs($inactive,'sanctum')->getJson('/api/admin/orders')->assertUnauthorized();
    }
}
