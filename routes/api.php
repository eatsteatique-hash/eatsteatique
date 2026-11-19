<?php

use App\Http\Controllers\Api\AdminAuthController;
use App\Http\Controllers\Api\AdminContentController;
use App\Http\Controllers\Api\AdminOrderController;
use App\Http\Controllers\Api\CloudinaryUploadController;
use App\Http\Controllers\Api\PublicController;
use App\Http\Middleware\EnsureAdminIsActive;
use Illuminate\Support\Facades\Route;

Route::get('/menu', [PublicController::class, 'menu']);
Route::get('/announcements', [PublicController::class, 'announcements']);
Route::post('/orders', [PublicController::class, 'createOrder'])->middleware('throttle:orders');
Route::get('/orders/{token}', [PublicController::class, 'showOrder'])->middleware('throttle:order-lookup');
Route::patch('/orders/{token}/cancel', [PublicController::class, 'cancelOrder'])->middleware('throttle:order-lookup');
Route::prefix('admin')->group(function () {
    Route::post('/auth/login', [AdminAuthController::class, 'login'])->middleware('throttle:admin-login');
    Route::middleware(['auth:sanctum', EnsureAdminIsActive::class, 'throttle:admin-actions'])->group(function () {
        Route::post('/auth/logout', [AdminAuthController::class, 'logout']);
        Route::get('/auth/me', [AdminAuthController::class, 'me']);
        Route::post('/cloudinary/upload', [CloudinaryUploadController::class, 'store']);
        Route::post('/orders/scan', [AdminOrderController::class, 'scan']);
        Route::get('/orders/pickup-code/{code}', [AdminOrderController::class, 'findByPickupCode']);
        Route::post('/orders/{order}/validate', [AdminOrderController::class, 'validateOrder']);
        Route::get('/orders', [AdminOrderController::class, 'index']);
        Route::get('/orders/{order}', [AdminOrderController::class, 'show']);
        Route::patch('/orders/{order}/status', [AdminOrderController::class, 'status']);
        Route::post('/orders/{order}/discount', [AdminOrderController::class, 'discount']);
        Route::post('/orders/{order}/payments', [AdminOrderController::class, 'payment']);
        Route::get('/announcements', [AdminContentController::class, 'announcements']);
        Route::post('/announcements', [AdminContentController::class, 'createAnnouncement']);
        Route::patch('/announcements/{announcement}', [AdminContentController::class, 'updateAnnouncement']);
        Route::delete('/announcements/{announcement}', [AdminContentController::class, 'deleteAnnouncement']);
        Route::post('/announcements/{announcement}/publish', [AdminContentController::class, 'publish']);
        Route::post('/announcements/{announcement}/unpublish', [AdminContentController::class, 'unpublish']);
        Route::get('/categories', [AdminContentController::class, 'categories']);
        Route::get('/sizes', [AdminContentController::class, 'sizes']);
        Route::get('/discounts', [AdminContentController::class, 'discounts']);
        Route::post('/categories', [AdminContentController::class, 'createCategory']);
        Route::patch('/categories/{category}', [AdminContentController::class, 'updateCategory']);
        Route::get('/products', [AdminContentController::class, 'products']);
        Route::post('/products', [AdminContentController::class, 'createProduct']);
        Route::patch('/products/{product}', [AdminContentController::class, 'updateProduct']);
        Route::delete('/products/{product}', [AdminContentController::class, 'deleteProduct']);
        Route::post('/products/{product}/variants', [AdminContentController::class, 'createVariant']);
        Route::patch('/variants/{variant}',[AdminContentController::class, 'updateVariant']);
    });
});
