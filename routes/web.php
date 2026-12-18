<?php

use App\Http\Controllers\AssetController;
use App\Http\Controllers\AssetMasterController;
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\PasswordChangeController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\ClientErrorController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FeatureManagementController;
use App\Http\Controllers\MaintenanceController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PerformanceController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ReportsController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TicketController;
use App\Http\Controllers\UserManagement\AnnouncementSettingsController;
use App\Http\Controllers\UserManagement\RegistrationApprovalController;
use App\Http\Controllers\UserManagement\UserManagementController;
use App\Http\Middleware\EnsureFeatureAccess;
use Illuminate\Support\Facades\Route;

// Diagnostik error dari WebView kiosk; ditulis ke log server.
Route::post('client-error', [ClientErrorController::class, 'store'])
    ->middleware('throttle:30,1')
    ->name('client-error');

Route::middleware('guest')->group(function () {
    Route::get('login', [AuthenticatedSessionController::class, 'create'])->name('login');
    Route::post('login', [AuthenticatedSessionController::class, 'store']);
    Route::get('register', [RegisteredUserController::class, 'create'])->name('register');
    Route::post('register', [RegisteredUserController::class, 'store'])
        ->middleware('throttle:5,1')
        ->name('register.store');
});

Route::middleware(['auth', EnsureFeatureAccess::class])->group(function () {
    Route::get('/', [DashboardController::class, 'index'])->name('home');
    Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');

    // Gerbang wajib ganti sandi setelah reset oleh admin.
    Route::get('password/change', [PasswordChangeController::class, 'edit'])->name('password.change');
    Route::patch('password/change', [PasswordChangeController::class, 'update'])->name('password.change.update');

    Route::get('notifications/{notification}/open', [NotificationController::class, 'open'])->name('notifications.open');

    Route::get('profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::post('profile/avatar', [ProfileController::class, 'updateAvatar'])->name('profile.avatar.update');
    Route::delete('profile/avatar', [ProfileController::class, 'destroyAvatar'])->name('profile.avatar.destroy');

    Route::get('reports', [ReportsController::class, 'index'])
        ->middleware('reports')
        ->name('reports.index');

    Route::get('performance', [PerformanceController::class, 'index'])
        ->middleware('reports')
        ->name('performance.index');

    Route::get('tickets', [TicketController::class, 'index'])->name('tickets.index');
    Route::post('tickets/sync-trisco', [TicketController::class, 'syncTrisco'])->name('tickets.syncTrisco');
    Route::get('tickets/{ticket}', [TicketController::class, 'show'])->name('tickets.show');
    Route::get('tickets/{ticket}/evidence/{type}', [TicketController::class, 'evidence'])->name('tickets.evidence');
    Route::patch('tickets/{ticket}', [TicketController::class, 'update'])->name('tickets.update');
    Route::patch('tickets/{ticket}/assign', [TicketController::class, 'assign'])->name('tickets.assign');
    Route::patch('tickets/{ticket}/status', [TicketController::class, 'updateStatus'])->name('tickets.status');
    Route::patch('tickets/{ticket}/triage', [TicketController::class, 'triage'])->name('tickets.triage');
    Route::patch('tickets/{ticket}/csat', [TicketController::class, 'csat'])->name('tickets.csat');
    Route::patch('tickets/{ticket}/reopen', [TicketController::class, 'reopen'])->name('tickets.reopen');
    Route::post('tickets/{ticket}/queue-call', [TicketController::class, 'queueCall'])->name('tickets.queueCall');

    Route::get('ticket-queue', [TicketController::class, 'queueIndex'])->name('ticket-queue.index');
    Route::get('ticket-queue/{ticket}/announcement', [TicketController::class, 'queueAnnouncement'])->name('tickets.queueAnnouncement');
    Route::get('ticket-queue/hold-reminder', [TicketController::class, 'holdReminder'])->name('tickets.holdReminder');
    Route::post('tickets/{ticket}/comments', [TicketController::class, 'comment'])->name('tickets.comments.store');
    Route::delete('tickets', [TicketController::class, 'destroyMany'])->name('tickets.destroyMany');
    Route::delete('tickets/{ticket}', [TicketController::class, 'destroy'])->name('tickets.destroy');

    Route::get('projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::post('projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::get('projects/{project}', [ProjectController::class, 'show'])->name('projects.show');
    Route::patch('projects/{project}', [ProjectController::class, 'update'])->name('projects.update');
    Route::delete('projects/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');
    Route::post('projects/{project}/tasks', [TaskController::class, 'store'])->name('projects.tasks.store');
    Route::patch('projects/{project}/tasks/{task}', [TaskController::class, 'update'])->name('projects.tasks.update');
    Route::delete('projects/{project}/tasks/{task}', [TaskController::class, 'destroy'])->name('projects.tasks.destroy');

    // Aset: akses lewat fitur "Assets"; hapus hanya untuk manager/superuser.
    Route::get('settings/assets/overview', [AssetController::class, 'overview'])->name('assets.overview');
    Route::get('settings/assets/export', [AssetController::class, 'export'])->name('assets.export');
    Route::get('settings/assets', [AssetController::class, 'index'])->name('assets.index');
    Route::post('settings/assets', [AssetController::class, 'store'])->name('assets.store');
    Route::patch('settings/assets/{asset}', [AssetController::class, 'update'])->name('assets.update');
    Route::delete('settings/assets/{asset}', [AssetController::class, 'destroy'])->name('assets.destroy');
    Route::get('settings/master-assets', [AssetMasterController::class, 'index'])->name('master-assets.index');
    Route::post('settings/master-assets/categories', [AssetMasterController::class, 'storeCategory'])->name('master-assets.categories.store');
    Route::patch('settings/master-assets/categories/{category}', [AssetMasterController::class, 'updateCategory'])->name('master-assets.categories.update');
    Route::delete('settings/master-assets/categories/{category}', [AssetMasterController::class, 'destroyCategory'])->name('master-assets.categories.destroy');
    Route::post('settings/master-assets/sub-categories', [AssetMasterController::class, 'storeSubCategory'])->name('master-assets.sub-categories.store');
    Route::patch('settings/master-assets/sub-categories/{subCategory}', [AssetMasterController::class, 'updateSubCategory'])->name('master-assets.sub-categories.update');
    Route::delete('settings/master-assets/sub-categories/{subCategory}', [AssetMasterController::class, 'destroySubCategory'])->name('master-assets.sub-categories.destroy');

    // Operation / maintenance: akses lewat fitur "Maintenance".
    Route::get('maintenance', [MaintenanceController::class, 'index'])->name('maintenance.index');
    Route::post('maintenance/generate', [MaintenanceController::class, 'generateDaily'])->name('maintenance.generate');
    Route::post('maintenance/scan', [MaintenanceController::class, 'scanAsset'])->name('maintenance.scan');
    Route::get('maintenance/doorlock', [MaintenanceController::class, 'doorlock'])->name('maintenance.doorlock');
    Route::get('maintenance/cctv', [MaintenanceController::class, 'cctv'])->name('maintenance.cctv');
    Route::get('maintenance/pc-physical', [MaintenanceController::class, 'pc'])->name('maintenance.pc');
    Route::get('maintenance/change-logs', [MaintenanceController::class, 'changeLogs'])->name('maintenance.change-logs');
    Route::get('maintenance/schedules', [MaintenanceController::class, 'schedules'])->name('maintenance.schedules');
    Route::post('maintenance/schedules', [MaintenanceController::class, 'storeSchedule'])->name('maintenance.schedules.store');
    Route::patch('maintenance/schedules/{schedule}', [MaintenanceController::class, 'updateSchedule'])->name('maintenance.schedules.update');
    Route::delete('maintenance/schedules/{schedule}', [MaintenanceController::class, 'destroySchedule'])->name('maintenance.schedules.destroy');
    Route::post('maintenance/units', [MaintenanceController::class, 'storeUnit'])->name('maintenance.units.store');
    Route::patch('maintenance/units/{unit}', [MaintenanceController::class, 'updateUnit'])->name('maintenance.units.update');
    Route::delete('maintenance/units/{unit}', [MaintenanceController::class, 'destroyUnit'])->name('maintenance.units.destroy');
    Route::patch('maintenance/tasks/{task}', [MaintenanceController::class, 'checkTask'])->name('maintenance.tasks.check');

    // Superuser + manager; pembatasan per peran dilakukan di controller.
    Route::get('user-management', [UserManagementController::class, 'index'])->name('user-management.index');
    Route::post('user-management/users', [UserManagementController::class, 'storeUser'])->name('user-management.users.store');
    Route::post('user-management/divisions', [UserManagementController::class, 'storeDivision'])->name('user-management.divisions.store');
    Route::patch('user-management/divisions/{division}', [UserManagementController::class, 'updateDivision'])->name('user-management.divisions.update');
    Route::delete('user-management/divisions/{division}', [UserManagementController::class, 'destroyDivision'])->name('user-management.divisions.destroy');

    Route::middleware('superuser')->group(function () {
        Route::get('settings', [SettingController::class, 'index'])->name('settings.index');
        Route::get('settings/features', [FeatureManagementController::class, 'index'])->name('settings.features.index');
        Route::patch('settings/features/{user}', [FeatureManagementController::class, 'update'])->name('settings.features.update');

        Route::get('registrations', [RegistrationApprovalController::class, 'index'])->name('registrations.index');
        Route::patch('registrations/{user}/approve', [RegistrationApprovalController::class, 'approve'])->name('registrations.approve');
        Route::patch('registrations/{user}/reject', [RegistrationApprovalController::class, 'reject'])->name('registrations.reject');

        Route::prefix('user-management')->name('user-management.')->group(function () {
            Route::get('announcement', [AnnouncementSettingsController::class, 'edit'])->name('announcement.edit');
            Route::patch('announcement', [AnnouncementSettingsController::class, 'update'])->name('announcement.update');
            Route::patch('announcement/voice', [AnnouncementSettingsController::class, 'updateVoice'])->name('announcement.voice');
            Route::post('announcement/voice', [AnnouncementSettingsController::class, 'uploadVoice'])->name('announcement.voice.upload');
            Route::post('announcement/preview', [AnnouncementSettingsController::class, 'previewVoice'])->middleware('throttle:60,1')->name('announcement.preview');
            Route::patch('users/{user}', [UserManagementController::class, 'updateUser'])->name('users.update');
            Route::patch('users/{user}/password', [UserManagementController::class, 'resetUserPassword'])->name('users.password');
            Route::delete('users/{user}', [UserManagementController::class, 'destroyUser'])->name('users.destroy');
            Route::delete('users', [UserManagementController::class, 'bulkDestroyUsers'])->name('users.bulk-destroy');
            Route::post('departments', [UserManagementController::class, 'storeDepartment'])->name('departments.store');
            Route::patch('departments/{department}', [UserManagementController::class, 'updateDepartment'])->name('departments.update');
            Route::delete('departments/{department}', [UserManagementController::class, 'destroyDepartment'])->name('departments.destroy');
        });
    });
});
