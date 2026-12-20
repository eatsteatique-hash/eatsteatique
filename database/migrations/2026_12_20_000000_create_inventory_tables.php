<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_stores', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';
            $table->id();
            $table->string('name', 100)->unique('uq_inventory_stores_name');
            $table->string('notes', 255)->nullable();
            $table->smallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
        });

        Schema::create('inventory_items', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->string('name', 150);
            $table->string('unit', 20)->default('pcs');
            $table->decimal('current_stock', 12, 2)->default(0);
            $table->decimal('reorder_level', 12, 2)->default(0);
            $table->decimal('unit_cost', 10, 2)->nullable();
            $table->string('notes', 255)->nullable();
            $table->boolean('is_active')->default(true);
            $table->dateTime('deleted_at')->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent()->useCurrentOnUpdate();
            $table->unique(['store_id', 'name'], 'uq_inventory_items_store_name');
            $table->index('current_stock', 'idx_inventory_items_stock');
            $table->index('deleted_at', 'idx_inventory_items_deleted');
            $table->foreign('store_id', 'fk_inventory_items_store')->references('id')->on('inventory_stores')->cascadeOnUpdate()->restrictOnDelete();
        });

        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->engine = 'InnoDB';
            $table->charset = 'utf8mb4';
            $table->collation = 'utf8mb4_unicode_ci';
            $table->id();
            $table->unsignedBigInteger('item_id');
            $table->unsignedBigInteger('user_id')->nullable();
            $table->enum('type', ['initial', 'stock_in', 'stock_out', 'adjustment']);
            $table->decimal('quantity', 12, 2);
            $table->decimal('stock_after', 12, 2);
            $table->enum('reason', ['purchase', 'used', 'waste', 'expired', 'correction', 'other'])->nullable();
            $table->decimal('unit_cost', 10, 2)->nullable();
            $table->string('note', 255)->nullable();
            $table->dateTime('created_at')->useCurrent();
            $table->index(['item_id', 'created_at'], 'idx_inventory_mov_item_created');
            $table->index('created_at', 'idx_inventory_mov_created');
            $table->foreign('item_id', 'fk_inventory_movements_item')->references('id')->on('inventory_items')->cascadeOnUpdate()->restrictOnDelete();
            $table->foreign('user_id', 'fk_inventory_movements_user')->references('id')->on('users')->cascadeOnUpdate()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('inventory_items');
        Schema::dropIfExists('inventory_stores');
    }
};
