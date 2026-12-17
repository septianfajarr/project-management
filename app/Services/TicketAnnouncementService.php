<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\Ticket;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;

class TicketAnnouncementService
{
    /**
     * Template bawaan untuk notifikasi tiket.
     */
    public const DEFAULT_TEMPLATE = 'Perhatian. Notifikasi tiket. Nomor tiket {nomor}. {judul}. Bagian {bagian}. Divisi {divisi}. Pemohon {pemohon}. Status {status}. Terima kasih.';

    /**
     * Template bawaan untuk pengingat tiket yang belum diambil.
     */
    public const DEFAULT_REMINDER_TEMPLATE = 'Pengingat. Tiket nomor {nomor} belum diambil. {judul}. Bagian {bagian}. Status {status}. Mohon segera ditindaklanjuti. Terima kasih.';

    /**
     * Placeholder yang bisa dipakai di template, dikelompokkan seperti
     * data pada tiket Trisco mobile.
     *
     * @var array<int, array{label: string, items: array<string, string>}>
     */
    public const PLACEHOLDER_GROUPS = [
        [
            'label' => 'Ticket',
            'items' => [
                '{nomor}' => 'Local ticket number',
                '{trisco}' => 'Trisco ticket number',
                '{judul}' => 'Ticket subject',
                '{kategori}' => 'Category',
                '{status}' => 'Ticket status (Request, In Progress, Hold, Done)',
                '{prioritas}' => 'Ticket priority',
                '{device}' => 'Device',
                '{site}' => 'Site',
            ],
        ],
        [
            'label' => 'Issue details',
            'items' => [
                '{pemohon}' => 'Requester name',
                '{bagian}' => 'Department',
                '{divisi}' => 'Requester division',
                '{keluhan}' => 'Complaint',
                '{extensi}' => 'Extension',
                '{ip}' => 'IP address',
            ],
        ],
        [
            'label' => 'People',
            'items' => [
                '{pic}' => 'PIC',
                '{edp}' => 'EDP',
                '{petugas}' => 'Calling staff name',
            ],
        ],
        [
            'label' => 'Dates',
            'items' => [
                '{tanggal_issue}' => 'Issue date',
                '{tanggal_respon}' => 'Response date',
                '{tanggal_selesai}' => 'Solved date',
            ],
        ],
        [
            'label' => 'Activity',
            'items' => [
                '{log}' => 'Activity log',
            ],
        ],
    ];

    public const TEMPLATE_KEY = 'queue.announcement_template';

    public const REMINDER_TEMPLATE_KEY = 'queue.reminder_template';

    public const VOICE_KEY = 'queue.voice_model';

    /**
     * Kalimat contoh untuk mencoba voice pack.
     */
    public const PREVIEW_TEXT = 'Perhatian. Notifikasi tiket. Nomor tiket 12. Printer lantai dua tidak bisa mencetak. Bagian IT. Divisi Jaringan. Pemohon Siti Rahma. Status In Progress. Terima kasih.';

    /**
     * Pengingat tetap untuk tiket yang berstatus Hold.
     */
    public const HOLD_REMINDER_TEXT = 'Apakah ada kendala di lapangan? Jika tidak jangan lupa untuk memperbarui statusnya. Terima kasih.';

    /**
     * Nama bulan Indonesia untuk tanggal yang diucapkan.
     *
     * @var array<int, string>
     */
    protected const MONTHS = [
        1 => 'Januari',
        2 => 'Februari',
        3 => 'Maret',
        4 => 'April',
        5 => 'Mei',
        6 => 'Juni',
        7 => 'Juli',
        8 => 'Agustus',
        9 => 'September',
        10 => 'Oktober',
        11 => 'November',
        12 => 'Desember',
    ];

    /**
     * Template pemberitahuan tiket masuk yang aktif.
     */
    public function template(): string
    {
        return Setting::get(self::TEMPLATE_KEY) ?? self::DEFAULT_TEMPLATE;
    }

    /**
     * Template pengingat tiket belum diambil yang aktif.
     */
    public function reminderTemplate(): string
    {
        return Setting::get(self::REMINDER_TEMPLATE_KEY) ?? self::DEFAULT_REMINDER_TEMPLATE;
    }

    /**
     * Teks pemberitahuan tiket masuk.
     */
    public function text(Ticket $ticket, ?string $calledBy = null): string
    {
        return $this->render($this->template(), $ticket, $calledBy);
    }

    /**
     * Teks pengingat untuk tiket yang belum diambil.
     */
    public function reminderText(Ticket $ticket): string
    {
        return $this->render($this->reminderTemplate(), $ticket, null);
    }

    /**
     * Apakah mesin TTS (Piper) siap dipakai di server ini.
     */
    public function available(): bool
    {
        return (bool) config('services.piper.enabled') && $this->runtime() !== null;
    }

    /**
     * Folder tempat voice pack Piper disimpan.
     */
    public function voicesDir(): string
    {
        return (string) config('services.piper.voices_dir', storage_path('app/tts/voices'));
    }

    /**
     * Daftar voice pack yang terpasang (punya file .onnx dan .onnx.json).
     *
     * @return array<int, array{file: string, size: int, active: bool}>
     */
    public function voices(): array
    {
        $dir = $this->voicesDir();

        if (! File::isDirectory($dir)) {
            return [];
        }

        $active = $this->activeVoice();

        return collect(File::files($dir))
            ->filter(fn (\SplFileInfo $file) => strtolower($file->getExtension()) === 'onnx'
                && File::exists($file->getPathname().'.json'))
            ->map(fn (\SplFileInfo $file) => [
                'file' => $file->getFilename(),
                'size' => $file->getSize(),
                'active' => $file->getFilename() === $active,
            ])
            ->sortBy('file')
            ->values()
            ->all();
    }

    /**
     * Nama file voice pack yang sedang dipakai.
     */
    public function activeVoice(): ?string
    {
        $selected = Setting::get(self::VOICE_KEY);

        if ($selected && $this->voicePath($selected)) {
            return basename($selected);
        }

        $fallback = config('services.piper.model');

        return $fallback ? basename($fallback) : null;
    }

    /**
     * Path lengkap sebuah voice pack, atau null bila tidak ada.
     * Hanya nama file yang diterima agar tidak bisa keluar dari folder voices.
     */
    public function voicePath(string $file): ?string
    {
        $path = $this->voicesDir().DIRECTORY_SEPARATOR.basename($file);

        return File::exists($path) ? $path : null;
    }

    /**
     * Path model suara aktif yang benar-benar ada di disk.
     */
    public function modelPath(): ?string
    {
        $active = $this->activeVoice();

        if ($active && ($path = $this->voicePath($active))) {
            return $path;
        }

        $fallback = config('services.piper.model');

        return $fallback && File::exists($fallback) ? $fallback : null;
    }

    /**
     * Versi singkat isi pengumuman; dipakai sebagai pembeda URL audio agar
     * cache browser tidak memutar suara lama setelah teks/pengaturan berubah.
     */
    public function version(Ticket $ticket, string $kind = 'incoming', ?string $calledBy = null): string
    {
        return substr(sha1($this->announcementText($ticket, $kind, $calledBy).'|'.$this->prosodySignature()), 0, 12);
    }

    /**
     * Buat file WAV pemberitahuan (disimpan permanen agar tidak diulang).
     */
    public function generate(Ticket $ticket, ?string $calledBy = null, string $kind = 'incoming'): ?string
    {
        if (! config('services.piper.enabled')) {
            return null;
        }

        $text = $this->announcementText($ticket, $kind, $calledBy);
        $target = $this->cachePath($text);

        if (File::exists($target)) {
            return $target;
        }

        return $this->synthesize($text, $target) ? $target : null;
    }

    /**
     * Buat contoh suara untuk voice pack tertentu (untuk tombol "play test").
     * Teks kustom dipakai bila dikirim, supaya admin bisa mendengar hasil editnya.
     */
    public function preview(string $voiceFile, ?string $text = null): ?string
    {
        if (! config('services.piper.enabled')) {
            return null;
        }

        $model = $this->voicePath($voiceFile);

        if (! $model) {
            return null;
        }

        $text = trim((string) preg_replace('/\s+/u', ' ', (string) $text));

        if ($text === '') {
            $text = self::PREVIEW_TEXT;
        }

        $this->prunePreviewCache();

        $target = storage_path(
            'app/tts-cache/preview-'.sha1($this->prosodySignature().'|'.$model.'|'.$text).'.wav',
        );

        if (File::exists($target)) {
            // Perpanjang masa simpan contoh yang masih dipakai.
            touch($target);

            return $target;
        }

        return $this->synthesize($text, $target, $model) ? $target : null;
    }

    /**
     * Hapus contoh suara lama supaya cache preview tidak tumbuh tanpa batas.
     */
    protected function prunePreviewCache(): void
    {
        $dir = storage_path('app/tts-cache');

        if (! File::isDirectory($dir)) {
            return;
        }

        $expiry = now()->subDays(7)->getTimestamp();

        foreach (File::glob($dir.'/preview-*.wav') as $file) {
            if (File::lastModified($file) < $expiry) {
                File::delete($file);
            }
        }
    }

    /**
     * Siapkan pemberitahuan di latar belakang supaya layar antrian tidak menunggu.
     */
    public function queueInBackground(Ticket $ticket): void
    {
        if (! config('services.piper.enabled') || $this->runtime() === null) {
            return;
        }

        Process::start([
            PHP_BINARY,
            base_path('artisan'),
            'tts:announcement',
            (string) $ticket->id,
        ]);
    }

    /**
     * Audio pengingat tiket Hold (teks tetap), atau null bila TTS tidak tersedia.
     */
    public function holdReminder(): ?string
    {
        if (! config('services.piper.enabled')) {
            return null;
        }

        $target = $this->holdReminderPath();

        if (File::exists($target)) {
            return $target;
        }

        return $this->synthesize(self::HOLD_REMINDER_TEXT, $target) ? $target : null;
    }

    /**
     * Versi audio pengingat Hold untuk cache-busting URL.
     */
    public function holdReminderVersion(): string
    {
        return substr(sha1($this->prosodySignature().'|'.self::HOLD_REMINDER_TEXT), 0, 12);
    }

    protected function holdReminderPath(): string
    {
        return storage_path(
            'app/tts-cache/hold-reminder-'.sha1($this->prosodySignature().'|'.self::HOLD_REMINDER_TEXT).'.wav',
        );
    }

    /**
     * Isi teks pengumuman untuk jenis tertentu.
     */
    protected function announcementText(Ticket $ticket, string $kind, ?string $calledBy): string
    {
        return $kind === 'reminder'
            ? $this->reminderText($ticket)
            : $this->text($ticket, $calledBy);
    }

    /**
     * Isi placeholder ke dalam template.
     */
    protected function render(string $template, Ticket $ticket, ?string $calledBy): string
    {
        $subject = trim((string) preg_replace('/\s+/u', ' ', $ticket->subject));
        $payload = is_array($ticket->external_payload) ? $ticket->external_payload : [];
        // Issue Trisco menyimpan Nama, Bagian, Site, Extention, IP, dan Keluhan
        // sebagai baris "Label : nilai". Tiket lokal memakai format yang sama.
        $issueText = trim((string) ($payload['PIC_Issue'] ?? '')."\n".(string) $ticket->description);
        $issue = fn (string ...$labels): ?string => $this->issueField($issueText, $labels);

        $replacements = [
            '{nomor}' => (string) $ticket->id,
            '{trisco}' => $this->firstFilled([$payload['Activity_Ticket'] ?? null]),
            '{judul}' => rtrim($subject, '.'),
            '{kategori}' => $this->firstFilled([$ticket->category, $payload['Activity_CatName'] ?? null]),
            '{status}' => $ticket->status === Ticket::STATUS_PROGRESS ? 'In Progress' : (string) $ticket->status,
            '{prioritas}' => (string) $ticket->priority,
            '{device}' => $this->firstFilled([$payload['Device'] ?? null]),
            '{site}' => $this->firstFilled([$payload['Site'] ?? null, $issue('Site')]),
            '{pemohon}' => $this->firstFilled([$ticket->requester?->name, $issue('Nama')], 'pengguna'),
            '{bagian}' => $this->firstFilled([$issue('Bagian'), $ticket->department?->name], 'umum'),
            '{divisi}' => $this->firstFilled([$ticket->requester?->division?->name], 'umum'),
            '{keluhan}' => $this->firstFilled([$issue('Keluhan'), $subject]),
            '{extensi}' => $this->firstFilled([
                $issue('No Extention', 'No Extension', 'Extention', 'Extension'),
            ]),
            '{ip}' => $this->firstFilled([$issue('Ip Address', 'IP Address', 'Ip')]),
            '{pic}' => $this->firstFilled([$payload['PIC_User'] ?? null]),
            '{edp}' => $this->firstFilled([$payload['PIC_EDP'] ?? null]),
            '{petugas}' => $calledBy ?: 'petugas',
            '{tanggal_issue}' => $this->spokenDate($payload['Issue_Date'] ?? null),
            '{tanggal_respon}' => $this->spokenDate($payload['Respon_Date'] ?? null),
            '{tanggal_selesai}' => $this->spokenDate($payload['Solved_Date'] ?? null),
            '{log}' => $this->firstFilled([$ticket->activity_log, $payload['Activity_log'] ?? null]),
        ];

        $text = str_replace(array_keys($replacements), array_values($replacements), $template);

        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }

    /**
     * Nilai pertama yang tidak kosong.
     *
     * @param  array<int, mixed>  $values
     */
    protected function firstFilled(array $values, string $fallback = 'tidak tersedia'): string
    {
        foreach ($values as $value) {
            if (! is_scalar($value)) {
                continue;
            }

            $value = trim((string) $value);

            if ($value !== '') {
                return $value;
            }
        }

        return $fallback;
    }

    /**
     * Ambil nilai dari baris issue berformat "Label : nilai".
     *
     * @param  array<int, string>  $labels
     */
    protected function issueField(string $text, array $labels): ?string
    {
        foreach ($labels as $label) {
            $pattern = '/^\s*'.preg_quote($label, '/').'\s*:\s*(.+?)\s*$/imu';

            if (preg_match($pattern, $text, $matches) === 1) {
                $value = trim($matches[1]);

                if ($value !== '') {
                    return $value;
                }
            }
        }

        return null;
    }

    /**
     * Tanggal ISO dari Trisco diformat agar enak dibaca saat diucapkan.
     */
    protected function spokenDate(mixed $value): string
    {
        if (! is_string($value) || trim($value) === '') {
            return '-';
        }

        try {
            $date = Carbon::parse($value);

            return $date->format('j').' '.self::MONTHS[(int) $date->format('n')].' '.$date->format('Y');
        } catch (\Throwable) {
            return 'tidak tersedia';
        }
    }

    /**
     * Jalankan Piper untuk satu kalimat ke file WAV.
     */
    protected function synthesize(string $text, string $target, ?string $model = null): bool
    {
        $runtime = $this->runtime($model);

        if ($runtime === null) {
            return false;
        }

        $temporary = $target.'.'.bin2hex(random_bytes(4)).'.part';

        File::ensureDirectoryExists(dirname($target));

        $lengthScale = (string) config('services.piper.length_scale', 1.05);
        $sentenceSilence = (string) config('services.piper.sentence_silence', 0.5);

        if ($runtime['type'] === 'python') {
            $result = Process::timeout(90)->run([
                $runtime['path'],
                '-m',
                'piper_tts',
                '-m',
                $runtime['model'],
                '-f',
                $temporary,
                '--length-scale',
                $lengthScale,
                '--sentence-silence',
                $sentenceSilence,
                '--',
                $text,
            ]);
        } else {
            $result = Process::timeout(90)->input($text)->run([
                $runtime['path'],
                '-m',
                $runtime['model'],
                '-f',
                $temporary,
                '--length_scale',
                $lengthScale,
            ]);
        }

        if (! $result->successful() || ! File::exists($temporary) || File::size($temporary) < 1000) {
            File::delete($temporary);

            Log::warning('Ticket announcement TTS failed.', [
                'exit_code' => $result->exitCode(),
                'voice' => $runtime['model'],
                'output' => trim($result->errorOutput().' '.$result->output()),
            ]);

            return false;
        }

        if (File::exists($target)) {
            File::delete($temporary);

            return true;
        }

        try {
            File::move($temporary, $target);
        } catch (\Throwable) {
            File::delete($temporary);

            return File::exists($target);
        }

        return true;
    }

    /**
     * @return array{type: string, path: string, model: string}|null
     */
    protected function runtime(?string $model = null): ?array
    {
        $model ??= $this->modelPath();

        if (! $model || ! File::exists($model)) {
            return null;
        }

        $python = config('services.piper.python');

        if ($python && File::exists($python)) {
            return ['type' => 'python', 'path' => $python, 'model' => $model];
        }

        $binary = config('services.piper.binary');

        if ($binary && File::exists($binary)) {
            return ['type' => 'binary', 'path' => $binary, 'model' => $model];
        }

        return null;
    }

    protected function cachePath(string $text): string
    {
        return storage_path('app/tts-cache/'.sha1($text.'|'.$this->prosodySignature()).'.wav');
    }

    /**
     * Pengaturan tempo, jeda, dan model suara yang memengaruhi hasil audio.
     */
    protected function prosodySignature(): string
    {
        $model = $this->modelPath();
        // Sertakan sidik file model agar cache lama tidak dipakai setelah
        // voice pack diganti dengan nama file yang sama.
        $fingerprint = $model && File::exists($model)
            ? File::lastModified($model).':'.File::size($model)
            : '';

        return implode('|', [
            (string) config('services.piper.length_scale', 1.05),
            (string) config('services.piper.sentence_silence', 0.5),
            (string) $model,
            $fingerprint,
        ]);
    }
}
