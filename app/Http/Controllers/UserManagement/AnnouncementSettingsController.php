<?php

namespace App\Http\Controllers\UserManagement;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\TicketAnnouncementService;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AnnouncementSettingsController extends Controller
{
    /**
     * Halaman pengaturan teks dan suara pengumuman antrian (khusus administrator).
     */
    public function edit(TicketAnnouncementService $announcements): Response
    {
        return Inertia::render('UserManagement/AnnouncementSettings', [
            'template' => $announcements->template(),
            'defaultTemplate' => TicketAnnouncementService::DEFAULT_TEMPLATE,
            'reminderTemplate' => $announcements->reminderTemplate(),
            'defaultReminderTemplate' => TicketAnnouncementService::DEFAULT_REMINDER_TEMPLATE,
            'placeholderGroups' => TicketAnnouncementService::PLACEHOLDER_GROUPS,
            'voices' => $announcements->voices(),
            'activeVoice' => $announcements->activeVoice(),
            'voicesDir' => $announcements->voicesDir(),
            'maxUploadKb' => (int) config('services.piper.max_upload_kb', 204800),
            'ttsAvailable' => $announcements->available(),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'template' => ['sometimes', 'required', 'string', 'max:500'],
            'reminder_template' => ['sometimes', 'required', 'string', 'max:500'],
        ]);

        if ($data === []) {
            throw ValidationException::withMessages([
                'template' => 'Enter the notification text first.',
            ]);
        }

        if (array_key_exists('template', $data)) {
            Setting::put(TicketAnnouncementService::TEMPLATE_KEY, trim($data['template']));
        }

        if (array_key_exists('reminder_template', $data)) {
            Setting::put(TicketAnnouncementService::REMINDER_TEMPLATE_KEY, trim($data['reminder_template']));
        }

        return back()->with('status', 'Ticket notification text saved.');
    }

    /**
     * Ganti voice pack aktif dari daftar yang sudah terpasang.
     */
    public function updateVoice(Request $request, TicketAnnouncementService $announcements): RedirectResponse
    {
        $data = $request->validate([
            'voice' => ['required', 'string'],
        ]);

        if (! $announcements->voicePath($data['voice'])) {
            throw ValidationException::withMessages([
                'voice' => 'Voice pack not found in the voices folder.',
            ]);
        }

        Setting::put(TicketAnnouncementService::VOICE_KEY, basename($data['voice']));

        return back()->with('status', 'Announcement voice updated.');
    }

    /**
     * Unggah voice pack Piper baru (.onnx + .onnx.json) lalu aktifkan.
     */
    public function uploadVoice(Request $request, TicketAnnouncementService $announcements): RedirectResponse
    {
        $max = (int) config('services.piper.max_upload_kb', 204800);

        $request->validate([
            'model' => [
                'required',
                'file',
                'max:'.$max,
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (strtolower($value->getClientOriginalExtension()) !== 'onnx') {
                        $fail('The voice model must be an .onnx file.');
                    }
                },
            ],
            'config' => [
                'required',
                'file',
                'max:2048',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (strtolower($value->getClientOriginalExtension()) !== 'json') {
                        $fail('The config file must be a .json file.');
                    } elseif (! isset(json_decode((string) $value->get(), true)['phoneme_id_map'])) {
                        $fail('The config file is not a valid Piper voice pack config.');
                    }
                },
            ],
        ]);

        $dir = $announcements->voicesDir();
        File::ensureDirectoryExists($dir);

        $modelName = preg_replace('/[^A-Za-z0-9._-]+/', '_', basename((string) $request->file('model')->getClientOriginalName()));

        if (! str_ends_with(strtolower($modelName), '.onnx')) {
            $modelName .= '.onnx';
        }

        $modelTarget = $dir.DIRECTORY_SEPARATOR.$modelName;
        $configTarget = $modelTarget.'.json';
        $modelUpload = $modelTarget.'.upload';
        $configUpload = $configTarget.'.upload';

        File::delete([$modelUpload, $configUpload]);
        $request->file('model')->move($dir, basename($modelUpload));
        $request->file('config')->move($dir, basename($configUpload));

        // Ganti file lama hanya setelah kedua file baru tersimpan.
        File::delete([$modelTarget, $configTarget]);
        File::move($modelUpload, $modelTarget);
        File::move($configUpload, $configTarget);

        Setting::put(TicketAnnouncementService::VOICE_KEY, $modelName);

        return back()->with('status', 'Voice pack uploaded and activated.');
    }

    /**
     * Contoh singkat suara untuk voice pack yang dipilih (belum harus disimpan).
     * Bila teks dikirim, teks itu yang dibacakan; jika tidak, kalimat contoh bawaan.
     */
    public function previewVoice(Request $request, TicketAnnouncementService $announcements): BinaryFileResponse
    {
        $data = $request->validate([
            'voice' => ['required', 'string', 'max:255'],
            'text' => ['nullable', 'string', 'max:500'],
        ]);

        $path = $announcements->preview($data['voice'], $data['text'] ?? null);

        abort_if($path === null, 404);

        return response()->file($path, [
            'Content-Type' => 'audio/wav',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }
}
