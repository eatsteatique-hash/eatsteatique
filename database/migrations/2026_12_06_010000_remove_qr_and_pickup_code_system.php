<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('order_scans');

        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique('uq_orders_pickup_code');
            $table->dropUnique('uq_orders_qr_token');
            $table->dropColumn(['pickup_code', 'qr_token', 'qr_expires_at']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('pickup_code', 6)->nullable()->unique('uq_orders_pickup_code');
            $table->string('qr_token', 64)->nullable()->unique('uq_orders_qr_token');
            $table->dateTime('qr_expires_at')->nullable();
        });

        Schema::create('order_scans', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('order_id')->nullable();
            $table->string('scanned_token', 100)->nullable();
            $table->unsignedBigInteger('scanned_by')->nullable();
            $table->enum('result', ['valid', 'already_validated', 'expired', 'cancelled', 'not_found']);
            $table->dateTime('scanned_at')->useCurrent();
            $table->index('order_id', 'idx_scans_order');
            $table->index('scanned_at', 'idx_scans_time');
            $table->foreign('order_id', 'fk_scans_order')->references('id')->on('orders')->cascadeOnUpdate()->nullOnDelete();
            $table->foreign('scanned_by', 'fk_scans_user')->references('id')->on('users')->cascadeOnUpdate()->nullOnDelete();
        });
    }
};
