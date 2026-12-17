<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Trisco Mobile API
    |--------------------------------------------------------------------------
    |
    | Sumber tiket dari aplikasi Trisco mobile. Endpoint yang dipakai:
    | GET {base_url}/api/troubleshoot/getTroubleshootIT/{status}/{department}/{user}
    |
    */

    'base_url' => env('TRISCO_API_URL'),

    'department' => env('TRISCO_API_DEPARTMENT', 'IT'),

    'user' => env('TRISCO_API_USER'),

    // Status yang ditarik; tiket dideduplikasi berdasarkan Activity_Id.
    'statuses' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('TRISCO_API_STATUSES', 'Hold,Solved')),
    ))),

    'timeout' => (int) env('TRISCO_API_TIMEOUT', 20),

    /*
    |--------------------------------------------------------------------------
    | Sinkronisasi otomatis
    |--------------------------------------------------------------------------
    |
    | Prototype: biarkan mati agar tiket yang dihapus tidak ditarik ulang.
    | Set TRISCO_AUTO_SYNC=true untuk mengaktifkan sync tiap 30 detik.
    |
    */
    'auto_sync' => (bool) env('TRISCO_AUTO_SYNC', false),

    // Status API Trisco -> status tiket lokal.
    'status_map' => [
        'Open' => 'Request',
        'New' => 'Request',
        'Request' => 'Request',
        'On Progress' => 'Progress',
        'On Proses' => 'Progress',
        'OnProses' => 'Progress',
        'OnProsess' => 'Progress',
        'In Progress' => 'Progress',
        'Progress' => 'Progress',
        'Process' => 'Progress',
        'Hold' => 'Hold',
        'Solved' => 'Done',
        'Done' => 'Done',
        'Closed' => 'Done',
    ],

    'default_status' => 'Progress',

    // Department lokal tempat tiket hasil tarikan ditempatkan (dicocokkan namanya).
    'local_department' => env('TRISCO_API_LOCAL_DEPARTMENT', 'IT'),

    // Interval pengingat untuk tiket berstatus Hold (dalam menit).
    'hold_reminder_minutes' => (int) env('TRISCO_HOLD_REMINDER_MINUTES', 30),

];
