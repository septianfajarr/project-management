<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'piper' => [
        'enabled' => env('PIPER_TTS_ENABLED', true),
        'python' => env('PIPER_TTS_PYTHON', storage_path('app/tts/venv/Scripts/python.exe')),
        'binary' => env('PIPER_TTS_BINARY', storage_path('app/tts/piper/piper.exe')),
        'model' => env('PIPER_TTS_MODEL', storage_path('app/tts/voices/id_ID-news_tts-medium.onnx')),
        'voices_dir' => env('PIPER_TTS_VOICES_DIR', storage_path('app/tts/voices')),
        'max_upload_kb' => (int) env('PIPER_TTS_MAX_UPLOAD_KB', 204800),
        // Tempo lebih lambat dan jeda kalimat lebih longgar agar terdengar santai.
        // Tempo 0.95x (sedikit lebih pelan dari normal): length_scale = 1 / 0.95.
        'length_scale' => (float) env('PIPER_TTS_LENGTH_SCALE', 1.05),
        'sentence_silence' => (float) env('PIPER_TTS_SENTENCE_SILENCE', 0.5),
    ],

];
