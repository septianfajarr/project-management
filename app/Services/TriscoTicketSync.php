<?php

namespace App\Services;

use App\Models\Department;
use App\Models\Ticket;
use App\Models\TicketQueueCall;
use App\Models\User;
use App\Support\TriscoDate;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class TriscoTicketSync
{
    public const SOURCE = 'trisco';

    /** @var Collection<string, Ticket>|null */
    protected ?Collection $existingTickets = null;

    /** @var array<string, bool>|null */
    protected ?array $deletedExternalIds = null;

    /** @var Collection<int, User>|null */
    protected ?Collection $knownUsers = null;

    /** @var array<int, bool>|null */
    protected ?array $activeCallTicketIds = null;

    protected ?int $supportDepartmentId = null;

    protected bool $cachesPrimed = false;

    /**
     * Tarik tiket dari API Trisco mobile lalu simpan / perbarui di aplikasi.
     *
     * @return array{fetched: int, created: int, updated: int, skipped: int, failed: int}
     */
    public function sync(): array
    {
        $result = ['fetched' => 0, 'created' => 0, 'updated' => 0, 'skipped' => 0, 'failed' => 0];
        $records = $this->fetch();

        $result['fetched'] = $records->count();

        if ($records->isEmpty()) {
            return $result;
        }

        $this->primeCaches();

        try {
            foreach ($records as $record) {
                try {
                    $result[$this->upsert($record)]++;
                } catch (\Throwable $exception) {
                    $result['failed']++;

                    Log::warning('Trisco ticket sync failed for one record.', [
                        'activity_id' => $record['Activity_Id'] ?? null,
                        'error' => $exception->getMessage(),
                    ]);
                }
            }
        } finally {
            $this->releaseCaches();
        }

        return $result;
    }

    /**
     * Muat data yang dipakai berulang selama satu siklus sinkronisasi supaya
     * tiap tiket tidak perlu query sendiri (52 tiket x 4 query -> 3 query).
     */
    protected function primeCaches(): void
    {
        $this->existingTickets = Ticket::query()
            ->where('external_source', self::SOURCE)
            ->get()
            ->keyBy(fn (Ticket $ticket) => (string) $ticket->external_id);

        $this->deletedExternalIds = DB::table('deleted_trisco_tickets')
            ->pluck('external_id')
            ->mapWithKeys(fn ($id) => [(string) $id => true])
            ->all();

        $this->knownUsers = User::query()->get(['id', 'nik', 'username']);
        $this->activeCallTicketIds = TicketQueueCall::query()
            ->where('status', 'called')
            ->pluck('ticket_id')
            ->mapWithKeys(fn ($id) => [(int) $id => true])
            ->all();
        $this->supportDepartmentId = null;
        $this->cachesPrimed = true;
    }

    protected function releaseCaches(): void
    {
        $this->existingTickets = null;
        $this->deletedExternalIds = null;
        $this->knownUsers = null;
        $this->activeCallTicketIds = null;
        $this->supportDepartmentId = null;
        $this->cachesPrimed = false;
    }

    /**
     * Ambil tiket dari semua status yang dikonfigurasi, dideduplikasi per Activity_Id.
     *
     * @return Collection<string, array<string, mixed>>
     */
    public function fetch(): Collection
    {
        $records = collect();
        $baseUrl = rtrim((string) config('trisco.base_url'), '/');
        $apiUser = (string) config('trisco.user');

        if ($baseUrl === '' || $apiUser === '') {
            Log::warning('Trisco API is not configured; set TRISCO_API_URL and TRISCO_API_USER.');

            return collect();
        }

        $department = rawurlencode((string) config('trisco.department'));
        $user = rawurlencode($apiUser);

        foreach ((array) config('trisco.statuses', []) as $status) {
            $url = "{$baseUrl}/api/troubleshoot/getTroubleshootIT/"
                .rawurlencode((string) $status)."/{$department}/{$user}";

            $response = Http::timeout((int) config('trisco.timeout', 20))
                ->acceptJson()
                ->get($url);

            if (! $response->successful()) {
                Log::warning('Trisco API request failed.', [
                    'status' => $status,
                    'http_status' => $response->status(),
                ]);

                continue;
            }

            foreach ($response->json('data') ?? [] as $record) {
                if (! is_array($record) || empty($record['Activity_Id'])) {
                    continue;
                }

                // Status yang diproses belakangan menang (mis. Solved setelah Hold).
                $records->put((string) $record['Activity_Id'], $record);
            }
        }

        return $records;
    }

    /**
     * @param  array<string, mixed>  $record
     * @return 'created'|'updated'|'skipped'
     */
    protected function upsert(array $record): string
    {
        $externalId = (string) $record['Activity_Id'];

        // Tiket yang sudah dihapus dari aplikasi tidak boleh masuk lagi
        // lewat sinkronisasi otomatis berikutnya.
        $isDeleted = $this->cachesPrimed && $this->deletedExternalIds !== null
            ? isset($this->deletedExternalIds[$externalId])
            : DB::table('deleted_trisco_tickets')->where('external_id', $externalId)->exists();

        if ($isDeleted) {
            return 'skipped';
        }

        $externalStatus = (string) ($record['Status'] ?? '');
        $status = (string) (config('trisco.status_map.'.$externalStatus)
            ?? config('trisco.default_status', Ticket::STATUS_PROGRESS));

        $ticket = $this->cachesPrimed
            ? $this->existingTickets?->get($externalId)
            : Ticket::query()
                ->where('external_source', self::SOURCE)
                ->where('external_id', $externalId)
                ->first();

        // Panggilan antrian lokal menaikkan status tiket ke Progress. Jangan
        // ditimpa kembali ke Request selama tiket masih punya panggilan aktif
        // dan Trisco belum mengubah statusnya.
        if ($ticket && $ticket->status === Ticket::STATUS_PROGRESS && $status === Ticket::STATUS_REQUEST) {
            $hasActiveCall = $this->cachesPrimed && $this->activeCallTicketIds !== null
                ? isset($this->activeCallTicketIds[$ticket->id])
                : TicketQueueCall::query()
                    ->where('ticket_id', $ticket->id)
                    ->where('status', 'called')
                    ->exists();

            if ($hasActiveCall) {
                $status = Ticket::STATUS_PROGRESS;
            }
        }

        $activityLog = is_string($record['Activity_log'] ?? null)
            ? trim((string) $record['Activity_log'])
            : null;

        $attributes = [
            'status' => $status,
            'external_status' => $externalStatus,
            'external_payload' => $record,
            'activity_log' => $activityLog,
            // Deskripsi selalu diselaraskan dengan data Trisco terbaru
            // pada setiap sinkronisasi (termasuk Activity_log).
            'description' => $this->description($record),
            // CSAT diturunkan dari data Trisco (satu arah, tidak ada umpan balik).
            'csat' => $this->calculateCsat($record),
            'csat_source' => 'trisco_auto',
            // Unit penanganan IT/EDP; asal pemohon disimpan terpisah.
            'department_id' => $this->supportDepartment(),
            'requester_department' => $this->explicitDepartment($record),
            // Samakan format subject & kategori dengan API Trisco.
            'subject' => $this->subject($record),
            'category' => $this->category($record),
        ];

        // Petugas Trisco (PIC_EDP / ID_EDP) dipetakan ke user lokal agar
        // tiket masuk ke halaman performa.
        $assigneeId = $this->resolveUser($record);

        if ($assigneeId !== null) {
            $attributes['assignee_id'] = $assigneeId;
        }

        if ($status === Ticket::STATUS_DONE) {
            // Pertahankan done_at lama bila Trisco tidak mengirim Solved_Date,
            // supaya setiap sinkronisasi tidak menulis ulang dan menyiarkan ulang.
            $attributes['done_at'] = $this->date($record['Solved_Date'] ?? null)
                ?? $ticket?->done_at
                ?? now();
        } elseif ($ticket?->status === Ticket::STATUS_DONE) {
            $attributes['done_at'] = null;
        }

        // Tanggal tiket mengikuti tanggal issue di Trisco.
        $issueDate = $this->date($record['Issue_Date'] ?? null)
            ?? $this->date($record['Activity_Date'] ?? null);

        if ($ticket) {
            $ticket->forceFill($attributes);

            if ($issueDate !== null && ! $ticket->created_at?->equalTo($issueDate)) {
                $ticket->created_at = $issueDate;
            }

            $ticket->save();

            return 'updated';
        }

        $ticket = new Ticket();
        $ticket->forceFill([
            ...$attributes,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'difficulty' => Ticket::DIFFICULTY_MEDIUM,
            // Requester dimatikan: selaras dengan Trisco mobile yang tidak
            // memakai konsep user pemohon di aplikasi ini.
            'requester_id' => null,
            'external_source' => self::SOURCE,
            'external_id' => $externalId,
        ]);

        if ($issueDate !== null) {
            $ticket->created_at = $issueDate;
        }

        $ticket->save();
        $this->existingTickets?->put($externalId, $ticket);

        return 'created';
    }

    /**
     * Subject mengikuti kategori dari API Trisco mobile.
     *
     * @param  array<string, mixed>  $record
     */
    protected function subject(array $record): string
    {
        $category = trim((string) ($record['Activity_CatName'] ?? ''));

        return Str::limit($category !== '' ? $category : 'Trisco', 250);
    }

    /**
     * @param  array<string, mixed>  $record
     */
    protected function description(array $record): string
    {
        $lines = [
            trim((string) ($record['PIC_Issue'] ?? '')),
            '',
            'Trisco ticket: '.($record['Activity_Ticket'] ?? '-'),
            'Category: '.($record['Activity_CatName'] ?? '-'),
            'PIC: '.($record['PIC_EDP'] ?? '-').' ('.($record['PIC_User'] ?? '-').')',
            'Issue date: '.($record['Issue_Date'] ?? '-'),
        ];

        if (! empty($record['Activity_log'])) {
            $lines[] = 'Log: '.$record['Activity_log'];
        }

        return implode("\n", $lines);
    }

    /**
     * Kategori mengikuti API Trisco; bila kosong, pakai pemetaan kata kunci.
     *
     * @param  array<string, mixed>  $record
     */
    protected function category(array $record): string
    {
        $apiCategory = trim((string) ($record['Activity_CatName'] ?? ''));

        if ($apiCategory !== '') {
            return $apiCategory;
        }

        $text = Str::lower(($record['PIC_Issue'] ?? ''));

        $map = [
            'Troubleshoot Jaringan' => ['network', 'jaringan', 'internet', 'wifi', 'lan'],
            'Troubleshoot CCTV' => ['cctv', 'kamera'],
            'Troubleshoot Hardware' => ['hardware', 'printer', 'komputer', 'scanner', 'monitor', 'laptop', 'pc '],
            'Re Install OS plus Application' => ['install', 'reinstall', 'os '],
            'Application Support' => ['access', 'akun', 'password', 'email', 'user', 'aplikasi', 'software'],
            'Repair Support' => ['request', 'permintaan', 'repair', 'perbaikan'],
        ];

        foreach ($map as $category => $keywords) {
            foreach ($keywords as $keyword) {
                if (str_contains($text, $keyword)) {
                    return $category;
                }
            }
        }

        return 'Help Support';
    }

    /**
     * Cocokkan ID user Trisco (mis. "edp.septian" atau NIK "0122.4656")
     * dengan user lokal lewat NIK, username, atau akhiran username.
     *
     * @param  array<string, mixed>  $record
     */
    protected function resolveUser(array $record): ?int
    {
        $candidates = array_filter([
            (string) ($record['PIC_EDP'] ?? ''),
            (string) ($record['ID_EDP'] ?? ''),
            (string) ($record['PIC_ID'] ?? ''),
        ]);

        if ($this->cachesPrimed && $this->knownUsers !== null) {
            foreach ($candidates as $candidate) {
                $user = $this->knownUsers->first(
                    fn (User $user) => $user->nik === $candidate || $user->username === $candidate,
                );

                if ($user) {
                    return $user->id;
                }

                if (str_contains($candidate, '.')) {
                    $short = substr($candidate, strrpos($candidate, '.') + 1);

                    if ($short !== '' && ! is_numeric($short)) {
                        $user = $this->knownUsers->first(
                            fn (User $user) => str_contains((string) $user->username, $short),
                        );

                        if ($user) {
                            return $user->id;
                        }
                    }
                }
            }

            return null;
        }

        foreach ($candidates as $candidate) {
            $user = User::query()
                ->where(fn ($query) => $query
                    ->where('nik', $candidate)
                    ->orWhere('username', $candidate))
                ->first();

            if ($user) {
                return $user->id;
            }

            // "edp.septian" -> cocokkan akhiran username "it.septian".
            if (str_contains($candidate, '.')) {
                $short = substr($candidate, strrpos($candidate, '.') + 1);

                if ($short !== '' && ! is_numeric($short)) {
                    $user = User::query()->where('username', 'like', '%'.$short)->first();

                    if ($user) {
                        return $user->id;
                    }
                }
            }
        }

        return null;
    }

    /**
     * Unit penanganan tiket. IT dan EDP adalah unit yang sama, jadi tiket
     * dimiliki departemen IT (dibuat bila belum ada).
     */
    protected function supportDepartment(): ?int
    {
        if ($this->supportDepartmentId !== null) {
            return $this->supportDepartmentId;
        }

        $name = config('trisco.local_department') ?: 'IT';

        return $this->supportDepartmentId = Department::query()->firstOrCreate(['name' => $name])->id;
    }

    /**
     * Nilai "Bagian : X" dari issue Trisco, disimpan sebagai asal pemohon.
     *
     * @param  array<string, mixed>  $record
     */
    protected function explicitDepartment(array $record): ?string
    {
        $issue = (string) ($record['PIC_Issue'] ?? '');

        if (preg_match('/Bagian\s*:\s*([^,\n]+)/i', $issue, $match)) {
            $name = trim(preg_replace('/\s+/', ' ', $match[1]) ?? $match[1]);

            return $name !== '' ? $name : null;
        }

        return null;
    }

    protected function date(?string $value): ?Carbon
    {
        return TriscoDate::toUtc($value);
    }

    /**
     * Turunkan CSAT dari status tiket Trisco mobile.
     *
     * Solved = masalah teratasi (puas, 5).
     * Hold = masih menunggu/ditangani (netral, 3).
     * Lainnya = belum dapat dinilai (null).
     *
     * @param  array<string, mixed>  $record
     */
    protected function calculateCsat(array $record): ?int
    {
        $status = trim((string) ($record['Status'] ?? ''));

        return match ($status) {
            'Solved' => 5,
            'Hold' => 3,
            default => null,
        };
    }
}
