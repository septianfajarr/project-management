<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingController extends Controller
{
    /**
     * Halaman daftar pengaturan (khusus administrator).
     */
    public function index(Request $request): Response
    {
        abort_unless($request->user()->isSuperuser(), 403);

        return Inertia::render('Settings/Index', [
            'settings' => [
                [
                    'key' => 'user-control',
                    'title' => 'User control',
                    'description' => 'Manage users, departments, divisions, and registration requests.',
                    'href' => '/user-management',
                    'access' => 'Superuser',
                ],
                [
                    'key' => 'announcement-text',
                    'title' => 'Announcement text',
                    'description' => 'Edit the spoken ticket notification text and the announcement voice pack.',
                    'href' => '/user-management/announcement',
                    'access' => 'Superuser',
                ],
                [
                    'key' => 'feature-management',
                    'title' => 'Feature management',
                    'description' => 'Choose which features each user can use with a checkbox.',
                    'href' => '/settings/features',
                    'access' => 'Superuser',
                ],
            ],
        ]);
    }
}
