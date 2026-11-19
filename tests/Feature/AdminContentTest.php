<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Size;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AdminContentTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        $admin = User::create(['name' => 'Admin', 'email' => 'content-admin@example.test', 'password' => 'secret', 'is_active' => true]);
        $this->actingAs($admin, 'sanctum');
        config()->set('images.allowed_hosts', ['res.cloudinary.com']);

        return $admin;
    }

    private function fixtures(): array
    {
        $category = Category::create(['name' => 'Coffee', 'slug' => 'coffee', 'product_type' => 'drink']);
        $size = Size::create(['code' => 'M', 'name' => 'Medium', 'sort_order' => 1]);

        return [$category, $size];
    }

    private function productPayload(Category $category, Size $size, array $overrides = []): array
    {
        return array_replace_recursive([
            'category_id' => $category->id,
            'name' => 'Iced Latte',
            'description' => 'Coffee and milk',
            'image_url' => null,
            'is_available' => true,
            'is_featured' => false,
            'variants' => [['size_id' => $size->id, 'temperature' => 'none', 'price' => '120.00', 'is_available' => true]],
        ], $overrides);
    }

    public function test_announcement_image_url_requires_https_and_an_allowed_host_but_accepts_empty(): void
    {
        $this->admin();
        $base = ['title' => 'News', 'body' => 'Cafe update', 'type' => 'news'];
        $announcement = $this->postJson('/api/admin/announcements', $base + ['image_url' => 'https://res.cloudinary.com/cafe/image.jpg'])->assertCreated()->json('data');
        $this->patchJson('/api/admin/announcements/'.$announcement['id'], ['image_url' => 'https://res.cloudinary.com/cafe/updated.jpg'])->assertOk();
        $this->postJson('/api/admin/announcements', $base + ['image_url' => 'http://res.cloudinary.com/cafe/image.jpg'])->assertUnprocessable();
        $this->postJson('/api/admin/announcements', $base + ['image_url' => 'https://example.com/image.jpg'])->assertUnprocessable()->assertJsonValidationErrors('image_url');
        $this->postJson('/api/admin/announcements', $base + ['image_url' => ''])->assertCreated();
    }

    public function test_admin_image_upload_is_authenticated_restricted_and_signed_on_the_server(): void
    {
        config()->set('services.cloudinary', [
            'cloud_name' => 'test-cloud',
            'api_key' => 'public-test-key',
            'api_secret' => 'private-test-secret',
            'upload_preset' => null,
        ]);
        Http::fake(['api.cloudinary.com/*' => Http::response(['secure_url' => 'https://res.cloudinary.com/test-cloud/image/upload/sample.png'], 200)]);
        $image = UploadedFile::fake()->createWithContent(
            'menu.png',
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=')
        );

        $this->postJson('/api/admin/cloudinary/upload', [])
            ->assertUnauthorized();

        $this->admin();
        $this->post('/api/admin/cloudinary/upload', ['image' => $image, 'kind' => 'products'])
            ->assertOk()
            ->assertJsonPath('image_url', 'https://res.cloudinary.com/test-cloud/image/upload/sample.png');

        Http::assertSent(fn (ClientRequest $request) => str_contains($request->url(), '/v1_1/test-cloud/image/upload'));
    }

    public function test_cloudinary_authentication_errors_explain_configuration_without_exposing_secrets(): void
    {
        config()->set('services.cloudinary', [
            'cloud_name' => 'test-cloud',
            'api_key' => 'public-test-key',
            'api_secret' => 'private-test-secret',
            'upload_preset' => null,
        ]);
        Http::fake(['api.cloudinary.com/*' => Http::response(['error' => ['message' => 'Invalid Signature'] ], 401)]);
        $this->admin();
        $image = UploadedFile::fake()->createWithContent(
            'menu.png',
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=')
        );

        $response = $this->post('/api/admin/cloudinary/upload', ['image' => $image, 'kind' => 'products'])
            ->assertStatus(502)
            ->assertJsonPath('message', 'Cloudinary rejected the upload signature. Verify the API key and API secret belong to the configured cloud, then refresh Laravel configuration. Signed uploads do not require an upload preset.');

        $this->assertStringNotContainsString('private-test-secret', $response->getContent());
    }

    public function test_product_create_update_and_validation_cover_variants_and_image_hosts(): void
    {
        $this->admin();
        [$category, $size] = $this->fixtures();
        $payload = $this->productPayload($category, $size, ['image_url' => 'https://res.cloudinary.com/cafe/product.jpg']);
        $created = $this->postJson('/api/admin/products', $payload)->assertCreated()->json('data');
        $this->assertCount(1, $created['variants']);
        $order = Order::create(['order_number' => '20261020-0001', 'customer_name' => 'Guest', 'order_type' => 'takeout', 'status' => 'pending', 'qr_token' => str_repeat('b', 64), 'subtotal' => '120.00', 'discount_amount' => '0.00', 'total' => '120.00']);
        $line = OrderItem::create(['order_id' => $order->id, 'variant_id' => $created['variants'][0]['id'], 'product_name' => 'Iced Latte', 'size_label' => 'Medium', 'temperature' => 'none', 'quantity' => 1, 'unit_price' => '120.00', 'line_total' => '120.00']);
        $this->patchJson('/api/admin/products/'.$created['id'], ['name' => 'Updated Latte', 'variants' => [['size_id' => $size->id, 'temperature' => 'none', 'price' => '145.00', 'is_available' => true]]])->assertOk()->assertJsonPath('data.name', 'Updated Latte')->assertJsonPath('data.variants.0.price', '145.00');
        $this->assertDatabaseHas('order_items', ['id' => $line->id, 'variant_id' => $created['variants'][0]['id'], 'product_name' => 'Iced Latte', 'unit_price' => '120.00', 'line_total' => '120.00']);

        $duplicate = $this->productPayload($category, $size, ['name' => 'Duplicate', 'variants' => [
            ['size_id' => $size->id, 'temperature' => 'none', 'price' => '99.00', 'is_available' => true],
            ['size_id' => $size->id, 'temperature' => 'none', 'price' => '110.00', 'is_available' => true],
        ]]);
        $this->postJson('/api/admin/products', $duplicate)->assertUnprocessable()->assertJsonValidationErrors('variants.1.size_id');
        $this->postJson('/api/admin/products', $this->productPayload($category, $size, ['name' => 'Zero', 'variants' => [['size_id' => $size->id, 'temperature' => 'none', 'price' => '0', 'is_available' => true]]]))->assertUnprocessable();
        $noVariants = $this->productPayload($category, $size, ['name' => 'No variants']);
        $noVariants['variants'] = [];
        $this->postJson('/api/admin/products', $noVariants)->assertUnprocessable();
        $this->postJson('/api/admin/products', $this->productPayload($category, $size, ['name' => 'Bad image', 'image_url' => 'https://elsewhere.example/image.jpg']))->assertUnprocessable()->assertJsonValidationErrors('image_url');
        $this->assertDatabaseHas('products', ['id' => $created['id'], 'name' => 'Updated Latte']);
    }

    public function test_deleting_a_product_keeps_historical_order_line_copy(): void
    {
        $this->admin();
        [$category, $size] = $this->fixtures();
        $product = Product::create(['category_id' => $category->id, 'name' => 'Latte']);
        $variant = ProductVariant::create(['product_id' => $product->id, 'size_id' => $size->id, 'temperature' => 'none', 'price' => '89.00']);
        $order = Order::create(['order_number' => '20261020-0001', 'customer_name' => 'Guest', 'order_type' => 'takeout', 'status' => 'pending', 'qr_token' => str_repeat('a', 64), 'subtotal' => '89.00', 'discount_amount' => '0.00', 'total' => '89.00']);
        $line = OrderItem::create(['order_id' => $order->id, 'variant_id' => $variant->id, 'product_name' => 'Latte', 'size_label' => 'Medium', 'temperature' => 'none', 'quantity' => 1, 'unit_price' => '89.00', 'line_total' => '89.00']);
        $this->deleteJson('/api/admin/products/'.$product->id)->assertOk();
        $this->assertDatabaseHas('order_items', ['id' => $line->id, 'variant_id' => null, 'product_name' => 'Latte', 'unit_price' => '89.00', 'line_total' => '89.00']);
        $this->getJson('/api/orders/'.$order->qr_token)->assertOk()->assertJsonPath('data.items.0.product_name', 'Latte')->assertJsonPath('data.items.0.unit_price', '89.00');
    }
}
