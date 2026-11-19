<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $t) {
            $t->id();
            $t->string('name', 80)->unique('uq_categories_name');
            $t->string('slug', 80)->unique('uq_categories_slug');
            $t->enum('product_type', ['drink', 'food'])->default('drink');
            $t->string('description', 255)->nullable();
            $t->smallInteger('display_order')->default(0);
            $t->boolean('is_active')->default(true);
            $t->dateTime('created_at')->useCurrent();
            $t->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
        });
        Schema::create('sizes', function (Blueprint $t) {
            $t->id();
            $t->string('code', 10)->unique('uq_sizes_code');
            $t->string('name', 40);
            $t->decimal('volume_oz', 5, 1)->nullable();
            $t->smallInteger('sort_order')->default(0);
        });
        Schema::create('products', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('category_id');
            $t->string('name', 120);
            $t->text('description')->nullable();
            $t->string('image_url', 255)->nullable();
            $t->boolean('is_available')->default(true);
            $t->boolean('is_featured')->default(false);
            $t->smallInteger('sort_order')->default(0);
            $t->dateTime('created_at')->useCurrent();
            $t->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
            $t->unique(['category_id', 'name'], 'uq_products_category_name');
            $t->index('is_available', 'idx_products_available');
            $t->foreign('category_id', 'fk_products_category')->references('id')->on('categories')->cascadeOnUpdate()->restrictOnDelete();
        });
        Schema::create('product_variants', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('product_id');
            $t->unsignedBigInteger('size_id');
            $t->enum('temperature', ['none', 'hot', 'iced'])->default('none');
            $t->decimal('price', 10, 2);
            $t->string('sku', 40)->nullable()->unique('uq_variant_sku');
            $t->boolean('is_available')->default(true);
            $t->dateTime('created_at')->useCurrent();
            $t->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
            $t->unique(['product_id', 'size_id', 'temperature'], 'uq_variant');
            $t->foreign('product_id', 'fk_variants_product')->references('id')->on('products')->cascadeOnUpdate()->cascadeOnDelete();
            $t->foreign('size_id', 'fk_variants_size')->references('id')->on('sizes')->cascadeOnUpdate()->restrictOnDelete();
        });
        Schema::create('addons', function (Blueprint $t) {
            $t->id();
            $t->string('name', 80)->unique('uq_addons_name');
            $t->decimal('price', 10, 2);
            $t->boolean('is_active')->default(true);
        });
        Schema::create('category_addons', function (Blueprint $t) {
            $t->unsignedBigInteger('category_id');
            $t->unsignedBigInteger('addon_id');
            $t->primary(['category_id', 'addon_id']);
            $t->foreign('category_id', 'fk_ca_category')->references('id')->on('categories')->cascadeOnUpdate()->cascadeOnDelete();
            $t->foreign('addon_id', 'fk_ca_addon')->references('id')->on('addons')->cascadeOnUpdate()->cascadeOnDelete();
        });
        Schema::create('announcements', function (Blueprint $t) {
            $t->id();
            $t->string('title', 150);
            $t->text('body');
            $t->enum('type', ['news', 'promo', 'menu_update', 'closure'])->default('news');
            $t->string('image_url', 255)->nullable();
            $t->boolean('is_pinned')->default(false);
            $t->boolean('is_published')->default(false);
            $t->dateTime('published_at')->nullable();
            $t->dateTime('expires_at')->nullable();
            $t->unsignedBigInteger('created_by')->nullable();
            $t->dateTime('created_at')->useCurrent();
            $t->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
            $t->index(['is_published', 'published_at', 'expires_at'], 'idx_ann_visible');
            $t->index('is_pinned', 'idx_ann_pinned');
            $t->foreign('created_by', 'fk_ann_user')->references('id')->on('users')->cascadeOnUpdate()->nullOnDelete();
        });
        Schema::create('discounts', function (Blueprint $t) {
            $t->id();
            $t->string('name', 80)->unique('uq_discounts_name');
            $t->enum('type', ['percent', 'fixed'])->default('percent');
            $t->decimal('value', 10, 2);
            $t->boolean('requires_id')->default(false);
            $t->boolean('is_active')->default(true);
            $t->date('valid_from')->nullable();
            $t->date('valid_until')->nullable();
        });
        Schema::create('orders', function (Blueprint $t) {
            $t->id();
            $t->string('order_number', 20)->unique('uq_orders_number');
            $t->string('customer_name', 100);
            $t->string('customer_phone', 20)->nullable();
            $t->enum('order_type', ['dine_in', 'takeout'])->default('dine_in');
            $t->enum('status', ['pending', 'validated', 'preparing', 'ready', 'completed', 'cancelled', 'expired'])->default('pending');
            $t->unsignedBigInteger('discount_id')->nullable();
            $t->decimal('subtotal', 10, 2)->default(0);
            $t->decimal('discount_amount', 10, 2)->default(0);
            $t->decimal('total', 10, 2)->default(0);
            $t->string('notes', 255)->nullable();
            $t->string('qr_token', 64)->unique('uq_orders_qr_token');
            $t->dateTime('qr_expires_at')->nullable();
            $t->dateTime('validated_at')->nullable();
            $t->unsignedBigInteger('validated_by')->nullable();
            $t->dateTime('created_at')->useCurrent();
            $t->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
            $t->index('status', 'idx_orders_status');
            $t->index('created_at', 'idx_orders_created');
            $t->foreign('validated_by', 'fk_orders_validator')->references('id')->on('users')->cascadeOnUpdate()->nullOnDelete();
            $t->foreign('discount_id', 'fk_orders_discount')->references('id')->on('discounts')->cascadeOnUpdate()->nullOnDelete();
        });
        Schema::create('order_items', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('order_id');
            $t->unsignedBigInteger('variant_id')->nullable();
            $t->string('product_name', 120);
            $t->string('size_label', 40)->nullable();
            $t->enum('temperature', ['none', 'hot', 'iced'])->default('none');
            $t->unsignedSmallInteger('quantity')->default(1);
            $t->decimal('unit_price', 10, 2);
            $t->decimal('line_total', 10, 2);
            $t->string('notes', 255)->nullable();
            $t->index('order_id', 'idx_items_order');
            $t->foreign('order_id', 'fk_items_order')->references('id')->on('orders')->cascadeOnUpdate()->cascadeOnDelete();
            $t->foreign('variant_id', 'fk_items_variant')->references('id')->on('product_variants')->cascadeOnUpdate()->nullOnDelete();
        });
        Schema::create('order_item_addons', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('order_item_id');
            $t->unsignedBigInteger('addon_id')->nullable();
            $t->string('addon_name', 80);
            $t->decimal('price', 10, 2);
            $t->unsignedSmallInteger('quantity')->default(1);
            $t->index('order_item_id', 'idx_oia_item');
            $t->foreign('order_item_id', 'fk_oia_item')->references('id')->on('order_items')->cascadeOnUpdate()->cascadeOnDelete();
            $t->foreign('addon_id', 'fk_oia_addon')->references('id')->on('addons')->cascadeOnUpdate()->nullOnDelete();
        });
        Schema::create('payments', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('order_id');
            $t->enum('method', ['cash', 'gcash', 'card', 'other'])->default('cash');
            $t->decimal('amount', 10, 2);
            $t->decimal('amount_tendered', 10, 2)->nullable();
            $t->decimal('change_given', 10, 2)->nullable();
            $t->string('reference_no', 60)->nullable();
            $t->enum('status', ['pending', 'paid', 'refunded', 'failed'])->default('pending');
            $t->dateTime('paid_at')->nullable();
            $t->dateTime('created_at')->useCurrent();
            $t->index('order_id', 'idx_payments_order');
            $t->foreign('order_id', 'fk_payments_order')->references('id')->on('orders')->cascadeOnUpdate()->cascadeOnDelete();
        });
        Schema::create('order_scans', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('order_id')->nullable();
            $t->string('scanned_token', 100)->nullable();
            $t->unsignedBigInteger('scanned_by')->nullable();
            $t->enum('result', ['valid', 'already_validated', 'expired', 'cancelled', 'not_found']);
            $t->dateTime('scanned_at')->useCurrent();
            $t->index('order_id', 'idx_scans_order');
            $t->index('scanned_at', 'idx_scans_time');
            $t->foreign('order_id', 'fk_scans_order')->references('id')->on('orders')->cascadeOnUpdate()->nullOnDelete();
            $t->foreign('scanned_by', 'fk_scans_user')->references('id')->on('users')->cascadeOnUpdate()->nullOnDelete();
        });
    }

    public function down(): void
    {
        foreach (['order_scans', 'payments', 'order_item_addons', 'order_items', 'orders', 'discounts', 'announcements', 'category_addons', 'addons', 'product_variants', 'products', 'sizes', 'categories'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
