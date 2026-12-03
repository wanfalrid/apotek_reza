<?php

use App\Enums\Role;
use App\Http\Controllers\Api\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\Admin\CourierController as AdminCourierController;
use App\Http\Controllers\Api\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Api\Admin\PrescriptionController as AdminPrescriptionController;
use App\Http\Controllers\Api\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Api\Admin\ReportController as AdminReportController;
use App\Http\Controllers\Api\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\Auth\PasswordResetController;
use App\Http\Controllers\Api\Auth\RegisterController;
use App\Http\Controllers\Api\Auth\SessionController;
use App\Http\Controllers\Api\Shop\AddressController;
use App\Http\Controllers\Api\Shop\CartController;
use App\Http\Controllers\Api\Shop\CatalogController;
use App\Http\Controllers\Api\Shop\CheckoutController;
use App\Http\Controllers\Api\Shop\OrderController;
use App\Http\Controllers\Api\Shop\PaymentController;
use App\Http\Controllers\Api\Shop\PrescriptionController;
use App\Http\Controllers\Api\Staff\OrderController as StaffOrderController;
use App\Http\Controllers\Api\Consult\ConsultationController;
use App\Http\Controllers\Api\Kurir\DeliveryController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\Shop\TrackingController;
use App\Http\Controllers\Api\StoreController;
use Illuminate\Support\Facades\Route;

/*
| Auth (Sanctum SPA cookie). The SPA calls GET /sanctum/csrf-cookie before these.
*/
Route::prefix('auth')->group(function () {
    Route::post('register', RegisterController::class)->middleware('throttle:register');
    Route::post('login', [SessionController::class, 'store'])->middleware('throttle:login');
    Route::post('forgot-password', [PasswordResetController::class, 'sendLink'])->middleware('throttle:password-reset');
    Route::post('reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:password-reset');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('me', [SessionController::class, 'show']);
        Route::patch('me', [SessionController::class, 'update']);
        Route::post('logout', [SessionController::class, 'destroy']);
    });
});

/*
| Public: store info and catalogue
*/
Route::get('store', StoreController::class);
Route::get('categories', [CatalogController::class, 'categories']);
Route::get('products', [CatalogController::class, 'index']);
Route::get('products/featured', [CatalogController::class, 'featured']);
Route::get('products/{product}', [CatalogController::class, 'show'])->name('products.show');
Route::post('delivery/quote', [CheckoutController::class, 'deliveryQuote'])->middleware('throttle:60,1');

/*
| Customer shopping
*/
Route::middleware(['auth:sanctum', 'role:'.Role::Customer->value])->group(function () {
    Route::get('cart', [CartController::class, 'index']);
    Route::post('cart', [CartController::class, 'store']);
    Route::patch('cart/{cartItem}', [CartController::class, 'update']);
    Route::delete('cart/{cartItem}', [CartController::class, 'destroy']);
    Route::delete('cart', [CartController::class, 'clear']);

    Route::apiResource('addresses', AddressController::class)->except('show');

    Route::get('prescriptions', [PrescriptionController::class, 'index']);
    Route::post('prescriptions', [PrescriptionController::class, 'store'])->middleware('throttle:20,60');

    Route::post('checkout/preview', [CheckoutController::class, 'preview']);
    Route::post('checkout', [CheckoutController::class, 'store'])->middleware('throttle:20,1');

    Route::get('orders', [OrderController::class, 'index']);
    Route::get('consultations', [ConsultationController::class, 'index']);
    Route::post('consultations', [ConsultationController::class, 'store'])->middleware('throttle:10,60');
    Route::post('orders/{order}/pay', [PaymentController::class, 'pay'])->middleware('throttle:10,1');
    Route::post('orders/{order}/cancel', [PaymentController::class, 'cancel']);
    Route::post('payments/{payment}/simulate', [PaymentController::class, 'simulate'])->middleware('throttle:10,1');
});

/*
| Midtrans server-to-server notification (signature-checked; no session, no CSRF)
*/
Route::post('payments/midtrans/notification', [PaymentController::class, 'notification'])->middleware('throttle:120,1');

/*
| Pharmacist and admin: prescription review and order handling
*/
Route::prefix('staff')
    ->middleware(['auth:sanctum', 'role:'.Role::Apoteker->value.'|'.Role::Admin->value])
    ->group(function () {
        Route::get('orders', [StaffOrderController::class, 'index']);
        Route::post('orders/{order}/prescription-review', [StaffOrderController::class, 'reviewPrescription']);
        Route::post('orders/{order}/status', [StaffOrderController::class, 'advance']);
        Route::post('orders/{order}/cancel', [StaffOrderController::class, 'cancel']);
    });

/*
| Shared, authorised per record by policies (owner, apoteker, admin)
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('orders/{order}', [OrderController::class, 'show']);
    Route::get('orders/{order}/tracking', [TrackingController::class, 'show']);
    Route::get('orders/{order}/proof', [TrackingController::class, 'proof']);

    Route::get('consultations/availability', [ConsultationController::class, 'availability']);
    Route::get('consultations/{consultation}', [ConsultationController::class, 'show']);
    Route::get('consultations/{consultation}/messages', [ConsultationController::class, 'messages']);
    Route::post('consultations/{consultation}/messages', [ConsultationController::class, 'post'])->middleware('throttle:60,1');
    Route::post('consultations/{consultation}/close', [ConsultationController::class, 'close']);
    Route::get('consultation-messages/{message}/image', [ConsultationController::class, 'image']);

    Route::get('notifications', [NotificationController::class, 'index']);
    Route::post('notifications/read-all', [NotificationController::class, 'readAll']);
    Route::post('notifications/{id}/read', [NotificationController::class, 'read']);
    Route::get('prescriptions/{prescription}', [PrescriptionController::class, 'show']);
    Route::get('prescriptions/{prescription}/file', [PrescriptionController::class, 'file']);
});

/*
| Pharmacist: consultation queue
*/
Route::prefix('apoteker')
    ->middleware(['auth:sanctum', 'role:'.Role::Apoteker->value])
    ->group(function () {
        Route::get('consultations', [ConsultationController::class, 'queue']);
        Route::post('consultations/{consultation}/claim', [ConsultationController::class, 'claim']);
    });

/*
| Courier: only orders assigned to them (OrderPolicy::delivers)
*/
Route::prefix('kurir')
    ->middleware(['auth:sanctum', 'role:'.Role::Kurir->value])
    ->group(function () {
        Route::get('orders', [DeliveryController::class, 'index']);
        Route::get('orders/{order}', [DeliveryController::class, 'show']);
        Route::post('orders/{order}/start', [DeliveryController::class, 'start']);
        // One point every 10–15 s while delivering; generous ceiling for retries.
        Route::post('orders/{order}/location', [DeliveryController::class, 'location'])->middleware('throttle:30,1');
        Route::post('orders/{order}/complete', [DeliveryController::class, 'complete']);
    });

/*
| Admin
*/
Route::prefix('admin')
    ->middleware(['auth:sanctum', 'role:'.Role::Admin->value])
    ->group(function () {
        Route::apiResource('users', UserController::class)->except('destroy');

        Route::get('dashboard', AdminDashboardController::class);
        Route::get('couriers', [AdminCourierController::class, 'index']);
        Route::post('orders/{order}/courier', [AdminCourierController::class, 'assign']);
        Route::get('settings', [AdminSettingsController::class, 'show']);
        Route::put('settings', [AdminSettingsController::class, 'update']);

        Route::apiResource('categories', AdminCategoryController::class)->except('show');

        Route::get('products', [AdminProductController::class, 'index']);
        Route::post('products', [AdminProductController::class, 'store']);
        Route::get('products/{product:id}', [AdminProductController::class, 'show']);
        // POST too: browsers cannot send multipart bodies with PATCH.
        Route::match(['patch', 'post'], 'products/{product:id}/update', [AdminProductController::class, 'update']);
        Route::delete('products/{product:id}', [AdminProductController::class, 'destroy']);

        Route::get('prescriptions', [AdminPrescriptionController::class, 'index']);
        Route::get('consultations', [ConsultationController::class, 'all']);
        Route::get('reports/sales', [AdminReportController::class, 'sales']);
        Route::get('reports/sales.csv', [AdminReportController::class, 'salesCsv']);
    });
