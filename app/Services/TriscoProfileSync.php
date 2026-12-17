<?php

namespace App\Services;

use App\Models\Department;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class TriscoProfileSync
{
    public const SOURCE = 'trisco';

    /**
     * Samakan data diri user lokal dengan API profile Trisco Mobile.
     *
     * Endpoint: GET {base_url}/api/profile/getProfile/{nik}
     *
     * @return 'updated'|'skipped'|'failed'
     */
    public function sync(User $user): string
    {
        $nik = trim((string) $user->nik);

        if ($nik === '') {
            return 'skipped';
        }

        $baseUrl = rtrim((string) config('trisco.base_url'), '/');

        if ($baseUrl === '') {
            Log::warning('Trisco API is not configured; set TRISCO_API_URL.');

            return 'failed';
        }

        $response = Http::timeout((int) config('trisco.timeout', 20))
            ->acceptJson()
            ->get($baseUrl.'/api/profile/getProfile/'.rawurlencode($nik));

        if (! $response->successful()) {
            Log::warning('Trisco profile request failed.', [
                'username' => $user->username,
                'http_status' => $response->status(),
            ]);

            return 'failed';
        }

        $data = (array) $response->json('data', []);

        if ($data === []) {
            return 'failed';
        }

        $attributes = [];

        $name = trim((string) ($data['name'] ?? ''));
        if ($name !== '') {
            $attributes['name'] = Str::title(Str::lower($name));
        }

        $email = trim((string) ($data['email'] ?? ''));
        if ($email !== '') {
            $attributes['email'] = $email;
        }

        $phone = trim((string) ($data['phone2'] ?? ''));
        if ($phone !== '') {
            $attributes['phone'] = $phone;
        }

        $site = trim((string) ($data['Site'] ?? ''));
        if ($site !== '') {
            $attributes['site'] = $site;
        }

        $position = trim((string) ($data['Position'] ?? ''));
        if ($position !== '') {
            $attributes['position'] = $position;
        }

        $employeeStatus = trim((string) ($data['EmployeeStatus'] ?? ''));
        if ($employeeStatus !== '') {
            $attributes['employee_status'] = $employeeStatus;
        }

        $joinedAt = $this->date($data['TglJoinTrisco'] ?? null);
        if ($joinedAt !== null) {
            $attributes['joined_at'] = $joinedAt;
        }

        $leaderNik = trim((string) ($data['LeaderNik'] ?? ''));
        if ($leaderNik !== '') {
            $attributes['leader_nik'] = $leaderNik;
        }

        $level = (string) ($data['Level'] ?? '');
        if (in_array($level, User::GRADES, true)) {
            $attributes['grade'] = $level;
        }

        $departmentName = trim(preg_replace('/\s+/', ' ', (string) ($data['Department'] ?? '')) ?? '');
        if ($departmentName !== '') {
            $attributes['department_id'] = $this->department($departmentName);
        }

        // Foto hanya diisi bila user belum punya avatar sendiri.
        if (! $user->avatar_path) {
            $avatar = $this->avatar($user, (string) ($data['img_employee'] ?? ''));

            if ($avatar !== null) {
                $attributes['avatar_path'] = $avatar;
            }
        }

        $user->forceFill($attributes)->save();

        return 'updated';
    }

    /**
     * Cocokkan nama departemen Trisco dengan departemen lokal (tanpa beda huruf besar/kecil).
     */
    protected function department(string $name): int
    {
        $existing = Department::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->first();

        return $existing?->id ?? Department::query()->create(['name' => $name])->id;
    }

    /**
     * Simpan foto profil dari API (base64) ke disk public.
     */
    protected function avatar(User $user, string $base64): ?string
    {
        if ($base64 === '') {
            return null;
        }

        $binary = base64_decode($base64, true);

        if ($binary === false || $binary === '') {
            return null;
        }

        $image = @getimagesizefromstring($binary);

        if ($image === false) {
            return null;
        }

        $extension = match ($image[2]) {
            IMAGETYPE_PNG => 'png',
            IMAGETYPE_WEBP => 'webp',
            default => 'jpg',
        };

        $path = 'avatars/trisco-'.$user->id.'.'.$extension;

        Storage::disk('public')->put($path, $binary);

        return $path;
    }

    /**
     * Tanggal dari API Trisco (mis. "15 February 2021").
     */
    protected function date(mixed $value): ?Carbon
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        try {
            return Carbon::parse($value);
        } catch (\Throwable) {
            return null;
        }
    }
}
