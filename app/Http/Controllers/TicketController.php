<?php

namespace App\Http\Controllers;

use App\Models\Department;
use App\Models\Ticket;
use App\Models\TicketQueueCall;
use App\Models\User;
use App\Models\WorkActivity;
use App\Notifications\TicketNotification;
use App\Services\TicketAnnouncementService;
use App\Services\TriscoTicketSync;
use App\Support\TriscoDate;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class TicketController extends Controller
{
    public function index(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        // Halaman Ticketing hanya untuk unit penanganan IT/EDP.
        if (! $user->isItSupport()) {
            return redirect()->route('home');
        }

        $this->authorize('viewAny', Ticket::class);

        $tickets = Ticket::query()
            ->with(['requester:id,name,username', 'assignee:id,name,username', 'department:id,name'])
            ->latest()
            ->get()
            ->map(function (Ticket $ticket): array {
                $payload = is_array($ticket->external_payload) ? $ticket->external_payload : [];
                $fields = $this->issueFields($payload);

                return [
                    'id' => $ticket->id,
                    'subject' => $ticket->subject,
                    'status' => $ticket->status,
                    'requester' => $ticket->requester?->name ?? 'Deleted user',
                    'assignee' => $ticket->assignee?->name,
                    'assigneeId' => $ticket->assignee_id,
                    'department' => $ticket->department?->name,
                    'departmentId' => $ticket->department_id,
                    'requesterDepartment' => $ticket->requester_department,
                    'priority' => $ticket->priority,
                    'category' => $ticket->category,
                    'difficulty' => $ticket->difficulty,
                    'reference' => $payload['Activity_Ticket'] ?? null,
                    'createdAt' => $ticket->created_at?->toIso8601String(),
                    // Field tabel Trisco mobile.
                    'externalId' => $ticket->external_id,
                    'externalStatus' => $ticket->external_status,
                    // API jarang mengisi Site; biasanya hanya ada di teks PIC_Issue.
                    'site' => $fields['site'] ?? ($payload['Site'] ?? null),
                    'issue' => $payload['PIC_Issue'] ?? $ticket->description,
                    'pic' => $ticket->assignee?->name ?? ($payload['PIC_EDP'] ?? null),
                    'respondDate' => TriscoDate::toUtc($payload['Respon_Date'] ?? null)?->toIso8601String(),
                ];
            });

        return Inertia::render('Ticketing/Index', [
            'tickets' => $tickets,
            'statuses' => Ticket::STATUSES,
            'priorities' => Ticket::PRIORITIES,
            'difficulties' => Ticket::DIFFICULTIES,
            'canSyncTrisco' => $user->isSuperuser()
                || $user->role === User::ROLE_MANAGER
                || (bool) $user->manage_ticket,
            'canDelete' => $user->isSuperuser(),
        ]);
    }

    public function show(Request $request, Ticket $ticket): Response
    {
        $this->authorize('view', $ticket);

        $ticket->load([
            'requester:id,name,username,email',
            'assignee:id,name,username',
            'department:id,name',
        ]);

        $user = $request->user();

        $history = WorkActivity::query()
            ->where('subject_type', Ticket::class)
            ->where('subject_id', $ticket->id)
            ->with(['actor:id,name', 'assignee:id,name'])
            ->latest('occurred_at')
            ->limit(50)
            ->get()
            ->map(fn (WorkActivity $activity) => [
                'id' => $activity->id,
                'event' => $activity->event,
                'actor' => $activity->actor?->name ?? 'System',
                'assignee' => $activity->assignee?->name,
                'fromStatus' => $activity->from_status,
                'toStatus' => $activity->to_status,
                'occurredAt' => $activity->occurred_at?->toIso8601String(),
            ]);

        $trisco = null;

        if ($ticket->external_payload) {
            $payload = $ticket->external_payload;
            $fields = $this->issueFields($payload);

            $trisco = [
                ...collect($payload)
                    ->except(['Trouble_Evidence', 'Solved_Evidence'])
                    ->all(),
                // API sering mengosongkan Site; ambil dari teks PIC_Issue bila ada.
                'Site' => $fields['site'] ?? ($payload['Site'] ?? null),
                'HasTroubleEvidence' => $this->hasEvidence($payload['Trouble_Evidence'] ?? null),
                'HasSolvedEvidence' => $this->hasEvidence($payload['Solved_Evidence'] ?? null),
            ];

            // Jam mentah Trisco adalah waktu lokal berlabel "Z"; ubah ke UTC
            // agar frontend menampilkannya kembali sebagai jam Jakarta.
            foreach (['Issue_Date', 'Respon_Date', 'Solved_Date', 'Activity_Date'] as $key) {
                if (is_string($payload[$key] ?? null) && $payload[$key] !== '') {
                    $trisco[$key] = TriscoDate::toUtc($payload[$key])?->toIso8601String()
                        ?? $payload[$key];
                }
            }
        }

        return Inertia::render('Ticketing/Show', [
            'ticket' => [
                'id' => $ticket->id,
                'subject' => $ticket->subject,
                'description' => $ticket->description,
                'status' => $ticket->status,
                'priority' => $ticket->priority,
                'category' => $ticket->category,
                'difficulty' => $ticket->difficulty,
                'csat' => $ticket->csat,
                'csatSource' => $ticket->csat_source,
                'firstResponseAt' => $ticket->first_response_at?->toIso8601String(),
                'closedReason' => $ticket->closed_reason,
                'holdReason' => $ticket->hold_reason,
                'requester' => $ticket->requester
                    ? [
                        'name' => $ticket->requester->name,
                        'username' => $ticket->requester->username,
                        'email' => $ticket->requester->email,
                    ]
                    : null,
                'assignee' => $ticket->assignee
                    ? [
                        'id' => $ticket->assignee->id,
                        'name' => $ticket->assignee->name,
                        'username' => $ticket->assignee->username,
                    ]
                    : null,
                'department' => $ticket->department?->name,
                'requesterDepartment' => $ticket->requester_department,
                'createdAt' => $ticket->created_at?->toIso8601String(),
                'doneAt' => $ticket->done_at?->toIso8601String(),
            ],
            'priorities' => Ticket::PRIORITIES,
            'can' => [
                'update' => $user->can('update', $ticket),
                'rateCsat' => $user->can('rateCsat', $ticket),
            ],
            'history' => $history,
            // Detail tiket dari API Trisco mobile (bila hasil tarikan).
            'trisco' => $trisco,
        ]);
    }

    /**
     * API Trisco memakai "-" untuk bukti yang tidak ada.
     */
    private function hasEvidence(mixed $value): bool
    {
        return is_string($value) && strlen($value) > 10 && $value !== '-';
    }

    /**
     * Tampilkan bukti foto dari payload Trisco (masalah / selesai).
     */
    public function evidence(Ticket $ticket, string $type): \Illuminate\Http\Response
    {
        $this->authorize('view', $ticket);

        $key = $type === 'solved' ? 'Solved_Evidence' : 'Trouble_Evidence';
        $raw = (string) ($ticket->external_payload[$key] ?? '');

        abort_unless($this->hasEvidence($raw), 404);

        // Buang prefix data URI bila ada.
        $raw = preg_replace('/^data:[^;]+;base64,/', '', $raw) ?? $raw;
        $binary = base64_decode($raw, true);

        abort_if($binary === false || $binary === '', 404);

        $mime = str_starts_with($binary, "\x89PNG") ? 'image/png' : 'image/jpeg';

        return response($binary, 200, [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    public function update(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->authorize('update', $ticket);

        $data = $request->validate([
            'subject' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:10000'],
            'priority' => ['required', 'string', Rule::in(Ticket::PRIORITIES)],
        ]);

        $ticket->update($data);

        WorkActivity::record('ticketing', 'ticket_updated', $ticket, $request->user(), $ticket->assignee, $ticket->department_id);

        return back()->with('status', 'Ticket updated.');
    }

    public function assign(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->authorize('assign', $ticket);

        $data = $request->validate([
            'assignee_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        $assignee = User::findOrFail($data['assignee_id']);

        if (! in_array($assignee->role, [User::ROLE_STAFF, User::ROLE_OPERATOR], true)) {
            throw ValidationException::withMessages([
                'assignee_id' => 'Tickets can only be assigned to staff or operators.',
            ]);
        }

        if ($ticket->department_id && $assignee->department_id !== $ticket->department_id) {
            throw ValidationException::withMessages([
                'assignee_id' => 'The assignee must be in the ticket department.',
            ]);
        }

        $ticket->update(['assignee_id' => $assignee->id]);

        WorkActivity::record('ticketing', 'ticket_assigned', $ticket, $request->user(), $assignee, $ticket->department_id);

        $this->notifyUsers(
            [$assignee, $ticket->requester],
            $request->user(),
            "Ticket #{$ticket->id} was assigned to {$assignee->name}",
            "/tickets/{$ticket->id}",
        );

        return back()->with('status', 'Ticket assigned.');
    }

    public function queueCall(Request $request, Ticket $ticket, TicketAnnouncementService $announcements): RedirectResponse
    {
        $this->authorize('queueCall', $ticket);

        $ticket->update(['status' => Ticket::STATUS_PROGRESS]);

        $call = TicketQueueCall::create([
            'ticket_id' => $ticket->id,
            'called_by' => $request->user()->id,
            'called_at' => now(),
            'status' => 'called',
        ]);

        WorkActivity::record(
            'ticketing',
            'ticket_queue_called',
            $ticket,
            $request->user(),
            $ticket->assignee,
            $ticket->department_id,
            ['queue_call_id' => $call->id],
        );

        $this->notifyUsers(
            array_filter([$ticket->assignee, $ticket->requester]),
            $request->user(),
            "Ticket #{$ticket->id} is now being called",
            "/tickets/{$ticket->id}",
        );

        $announcements->queueInBackground($ticket);

        return back()->with('status', 'Ticket called.');
    }

    public function queueAnnouncement(Request $request, Ticket $ticket, TicketAnnouncementService $announcements): BinaryFileResponse
    {
        $this->authorizeKiosk($request->user());
        $kind = $request->query('kind') === 'reminder' ? 'reminder' : 'incoming';

        $calledBy = $kind === 'incoming'
            ? TicketQueueCall::query()
                ->where('ticket_id', $ticket->id)
                ->with('calledBy:id,name')
                ->latest('called_at')
                ->first()?->calledBy?->name
            : null;

        $path = $announcements->generate($ticket, $calledBy, $kind);

        abort_if($path === null, 404);

        return response()->file($path, [
            'Content-Type' => 'audio/wav',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    /**
     * Audio pengingat untuk tiket Hold.
     */
    public function holdReminder(Request $request, TicketAnnouncementService $announcements): BinaryFileResponse
    {
        $this->authorizeKiosk($request->user());

        $path = $announcements->holdReminder();

        abort_if($path === null, 404);

        return response()->file($path, [
            'Content-Type' => 'audio/wav',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    public function queueIndex(Request $request, TicketAnnouncementService $announcements): Response
    {
        $this->authorizeKiosk($request->user());

        $user = $request->user();
        $departmentId = $user->isSuperuser() ? null : $user->department_id;
        $ttsReady = $announcements->available();

        // High paling atas, lalu Medium, Low; prioritas sama: yang paling lama dulu.
        $priorityOrder = "CASE priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END";

        $relations = [
            'requester:id,name,username,division_id',
            'requester.division:id,name',
            'department:id,name',
        ];

        $tickets = collect();

        // Jalur tiket: Request -> In Progress -> Hold. Satu query dengan urutan
        // status, lalu prioritas, lalu yang paling lama; Done diambil terpisah.
        $tickets = Ticket::query()
            ->whereIn('status', [Ticket::STATUS_REQUEST, Ticket::STATUS_PROGRESS, Ticket::STATUS_HOLD])
            ->when($departmentId, fn ($query) => $query->where('department_id', $departmentId))
            ->with($relations)
            ->orderByRaw(
                'CASE status WHEN ? THEN 0 WHEN ? THEN 1 ELSE 2 END',
                [Ticket::STATUS_REQUEST, Ticket::STATUS_PROGRESS],
            )
            ->orderByRaw($priorityOrder)
            ->oldest()
            ->get();

        // Tiket selesai cukup yang terbaru supaya layar tidak penuh.
        $tickets = $tickets->concat(
            Ticket::query()
                ->where('status', Ticket::STATUS_DONE)
                ->when($departmentId, fn ($query) => $query->where('department_id', $departmentId))
                ->with($relations)
                ->latest('updated_at')
                ->limit(8)
                ->get(),
        );

        $numbers = $this->dailyQueueNumbers($tickets);

        return Inertia::render('Ticketing/Queue', [
            'tickets' => $tickets
                ->map(fn (Ticket $ticket) => $this->queueTicketPayload(
                    $ticket,
                    $announcements,
                    $ttsReady,
                    null,
                    $numbers[$ticket->id] ?? null,
                ))
                ->values(),
            'nowCalling' => $this->nowCallingPayload($numbers),
            'stats' => [
                'request' => $tickets->where('status', Ticket::STATUS_REQUEST)->count(),
                'progress' => $tickets->where('status', Ticket::STATUS_PROGRESS)->count(),
                'hold' => $tickets->where('status', Ticket::STATUS_HOLD)->count(),
            ],
            'technicians' => $this->technicianAvailability(),
            'holdReminderMinutes' => (int) config('trisco.hold_reminder_minutes', 30),
            'holdReminderUrl' => $ttsReady
                ? route('tickets.holdReminder', ['v' => $announcements->holdReminderVersion()])
                : null,
            'holdReminderText' => TicketAnnouncementService::HOLD_REMINDER_TEXT,
        ]);
    }

    /**
     * Nomor urut harian: tiket pertama setiap hari dimulai dari 1.
     *
     * @param  Collection<int, Ticket>  $tickets
     * @return array<int, int>
     */
    private function dailyQueueNumbers($tickets): array
    {
        $numbers = [];

        // Hari mengikuti jam Jakarta (UTC+7), bukan tanggal UTC di database.
        $byDate = $tickets
            ->filter(fn (Ticket $ticket) => $ticket->created_at !== null)
            ->groupBy(fn (Ticket $ticket) => $ticket->created_at->timezone('Asia/Jakarta')->toDateString());

        foreach ($byDate->keys() as $date) {
            $start = Carbon::parse($date, 'Asia/Jakarta')->startOfDay()->utc();
            $end = $start->copy()->addDay();

            $positions = Ticket::query()
                ->where('created_at', '>=', $start)
                ->where('created_at', '<', $end)
                ->orderBy('id')
                ->pluck('id')
                ->flip()
                ->map(fn (int $index) => $index + 1)
                ->all();

            foreach ($byDate[$date] as $ticket) {
                $numbers[$ticket->id] = $positions[$ticket->id] ?? $ticket->id;
            }
        }

        return $numbers;
    }

    /**
     * Ketersediaan teknisi IT untuk layar kiosk.
     *
     * @return array<int, array<string, mixed>>
     */
    private function technicianAvailability(): array
    {
        $departmentName = config('trisco.local_department');
        $departmentId = $departmentName
            ? Department::query()->where('name', $departmentName)->value('id')
            : null;

        $technicians = User::query()
            ->whereIn('role', [User::ROLE_STAFF, User::ROLE_OPERATOR])
            ->where('status', User::STATUS_ACTIVE)
            ->when($departmentId, fn ($query) => $query->where('department_id', $departmentId))
            ->with([
                // Hanya tiket yang sedang dikerjakan yang membuat teknisi "Working".
                // Hold / Done berarti teknisi sudah tidak aktif mengerjakan.
                'assignedTickets' => fn ($query) => $query
                    ->where('status', Ticket::STATUS_PROGRESS)
                    ->latest('updated_at'),
            ])
            ->orderBy('name')
            ->get();

        $busyTickets = $technicians
            ->map(fn (User $technician) => $technician->assignedTickets->first())
            ->filter();
        $numbers = $this->dailyQueueNumbers($busyTickets->values());

        return $technicians
            ->map(function (User $technician) use ($numbers) {
                $busy = $technician->assignedTickets->first();

                return [
                    'id' => $technician->id,
                    'name' => $technician->name,
                    'avatar' => $technician->avatarUrl(),
                    'busyTicket' => $busy
                        ? [
                            'id' => $busy->id,
                            'number' => $numbers[$busy->id] ?? $busy->id,
                            'code' => $this->queueCode($busy->category),
                            'subject' => $busy->subject,
                            'status' => $busy->status,
                        ]
                        : null,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Hanya akun kiosk (announcement) dan superuser yang boleh membuka layar antrian.
     */
    private function authorizeKiosk(?User $user): void
    {
        abort_unless($user && ($user->isSuperuser() || $user->isAnnouncement()), 403);
    }

    /**
     * Tiket terakhir yang dipanggil untuk layar kiosk.
     *
     * @param  array<int, int>  $numbers
     * @return array<string, mixed>|null
     */
    private function nowCallingPayload(array $numbers = []): ?array
    {
        $call = TicketQueueCall::query()
            ->with([
                'ticket:id,subject,description,category,priority,department_id,status,created_at,requester_id,external_payload',
                'ticket.department:id,name',
                'ticket.requester:id,name',
                'calledBy:id,name',
            ])
            ->latest('called_at')
            ->first();

        // Panggilan terakhir tetap tampil sampai tiketnya benar-benar Done.
        if (! $call || $call->ticket?->status === Ticket::STATUS_DONE) {
            return null;
        }

        $fields = $this->issueFields($call->ticket?->external_payload ?? []);

        return [
            'callId' => $call->id,
            'ticketId' => $call->ticket_id,
            'number' => $numbers[$call->ticket_id] ?? $call->ticket_id,
            'queueDate' => $call->ticket?->created_at?->toDateString(),
            'subject' => $call->ticket?->subject,
            'issue' => $fields['problem'],
            'category' => $call->ticket?->category,
            'code' => $this->queueCode($call->ticket?->category),
            'priority' => $call->ticket?->priority,
            'requester' => $fields['name'] ?? $call->ticket?->requester?->name,
            'requesterDepartment' => $fields['department'],
            'requesterSite' => $fields['site'],
            'requesterIp' => $fields['ip'],
            'department' => $call->ticket?->department?->name,
            'status' => $call->ticket?->status,
            'calledBy' => $call->calledBy?->name,
            'calledAt' => $call->called_at?->toIso8601String(),
        ];
    }

    /**
     * Pecah isi issue Trisco ("Nama : ... Bagian : ... IP : ... Keluhan : ...")
     * menjadi field terpisah agar tampilan antrian rapi. Mendukung format
     * per baris maupun satu baris dipisah koma.
     *
     * @param  array<string, mixed>  $payload
     * @return array{problem: ?string, name: ?string, department: ?string, site: ?string, ip: ?string}
     */
    private function issueFields(array $payload): array
    {
        $issue = trim((string) ($payload['PIC_Issue'] ?? ''));

        $labels = [
            'nama' => 'name',
            'name' => 'name',
            'bagian' => 'department',
            'department' => 'department',
            'departemen' => 'department',
            'site' => 'site',
            'lokasi' => 'site',
            'ip' => 'ip',
            'ip address' => 'ip',
            'alamat ip' => 'ip',
            'keluhan' => 'problem',
            'keluhan/request' => 'problem',
            'kerusakan' => 'problem',
            'masalah' => 'problem',
            'issue' => 'problem',
            'no extention' => 'extension',
            'no extension' => 'extension',
            'extention' => 'extension',
            'extension' => 'extension',
            'extensi' => 'extension',
            'no telp' => 'extension',
        ];

        $fields = ['problem' => null, 'name' => null, 'department' => null, 'site' => null, 'ip' => null];

        if ($issue !== '') {
            $keyPattern = implode('|', array_map(
                fn (string $label) => preg_quote($label, '/'),
                array_keys($labels),
            ));
            $pattern = '/(?:^|[\r\n,;])\s*('.$keyPattern.')\s*:[ \t]*(.*?)(?=(?:[\r\n,;]\s*(?:'.$keyPattern.')\s*:)|\z)/is';

            if (preg_match_all($pattern, $issue, $matches, PREG_SET_ORDER)) {
                foreach ($matches as $match) {
                    $key = Str::lower((string) preg_replace('/\s+/', ' ', trim($match[1])));
                    $key = (string) preg_replace('/\s*\/\s*/', '/', $key);
                    $value = trim($match[2]);
                    $field = $labels[$key] ?? null;

                    if ($field === null || $field === 'extension' || $value === '' || $fields[$field] !== null) {
                        continue;
                    }

                    $fields[$field] = $value;
                }
            }
        }

        if ($fields['problem'] === null) {
            $fields['problem'] = $issue !== '' ? $issue : null;
        }

        return $fields;
    }

    /**
     * Kode singkat jenis tiket:
     * Hardware H, Help P, Software S, Jaringan J.
     */
    private function queueCode(?string $category): string
    {
        $category = Str::lower((string) $category);

        return match (true) {
            str_contains($category, 'jaringan'),
            str_contains($category, 'network') => 'J',
            str_contains($category, 'help') => 'P',
            str_contains($category, 'software'),
            str_contains($category, 'application'),
            str_contains($category, 'install') => 'S',
            default => 'H',
        };
    }

    /**
     * Info tiket untuk layar antrian.
     *
     * @return array<string, mixed>
     */
    private function queueTicketPayload(
        Ticket $ticket,
        TicketAnnouncementService $announcements,
        bool $ttsReady,
        ?string $calledBy = null,
        ?int $number = null,
    ): array {
        // Sumber data sama dengan kartu Now calling: pecah PIC_Issue Trisco
        // supaya nama & bagian pemohon yang tampil, bukan "Deleted user".
        $fields = $this->issueFields(is_array($ticket->external_payload) ? $ticket->external_payload : []);

        return [
            'id' => $ticket->id,
            'number' => $number ?? $ticket->id,
            'queueDate' => $ticket->created_at?->toDateString(),
            'subject' => $ticket->subject,
            'description' => Str::limit($ticket->description, 180),
            'priority' => $ticket->priority,
            'category' => $ticket->category,
            'code' => $this->queueCode($ticket->category),
            'status' => $ticket->status,
            'requester' => $fields['name'] ?? $ticket->requester?->name ?? 'Deleted user',
            'department' => $fields['department'] ?? $ticket->requester_department ?? $ticket->department?->name,
            'division' => $ticket->requester?->division?->name,
            'createdAt' => $ticket->created_at?->toIso8601String(),
            'ageDays' => (int) $ticket->created_at?->diffInDays(now()),
            'announcementText' => $announcements->text($ticket, $calledBy),
            'reminderText' => $announcements->reminderText($ticket),
            'announcementUrl' => $ttsReady ? route('tickets.queueAnnouncement', [
                'ticket' => $ticket,
                'kind' => 'incoming',
                'v' => $announcements->version($ticket, 'incoming', $calledBy),
            ]) : null,
            'reminderUrl' => $ttsReady ? route('tickets.queueAnnouncement', [
                'ticket' => $ticket,
                'kind' => 'reminder',
                'v' => $announcements->version($ticket, 'reminder'),
            ]) : null,
        ];
    }

    /**
     * Tarik tiket dari API Trisco mobile secara manual.
     */
    public function syncTrisco(Request $request, TriscoTicketSync $sync): RedirectResponse
    {
        $user = $request->user();

        abort_unless(
            $user->isSuperuser() || $user->role === User::ROLE_MANAGER || (bool) $user->manage_ticket,
            403,
        );

        $result = $sync->sync();

        return back()->with(
            'status',
            "Trisco sync: {$result['created']} created, {$result['updated']} updated, {$result['skipped']} skipped (deleted), {$result['fetched']} fetched.",
        );
    }

    public function updateStatus(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->authorize('updateStatus', $ticket);

        $data = $request->validate([
            'status' => ['required', 'string', Rule::in(Ticket::STATUSES)],
            'hold_reason' => [
                'nullable',
                'string',
                'max:2000',
                Rule::requiredIf($request->input('status') === Ticket::STATUS_HOLD),
            ],
            'closed_reason' => ['nullable', 'string', 'max:2000'],
        ]);

        $from = $ticket->status;

        $ticket->update([
            'status' => $data['status'],
            'hold_reason' => $data['status'] === Ticket::STATUS_HOLD ? ($data['hold_reason'] ?? null) : null,
            'closed_reason' => $data['status'] === Ticket::STATUS_DONE ? ($data['closed_reason'] ?? null) : null,
            'done_at' => $data['status'] === Ticket::STATUS_DONE ? now() : null,
        ]);

        WorkActivity::record(
            'ticketing',
            'ticket_status_changed',
            $ticket,
            $request->user(),
            $ticket->assignee,
            $ticket->department_id,
            ['from' => $from, 'to' => $data['status']],
        );

        $this->notifyUsers(
            [$ticket->requester, $ticket->assignee],
            $request->user(),
            "Ticket #{$ticket->id} status changed to {$data['status']}",
            "/tickets/{$ticket->id}",
        );

        return back()->with('status', 'Ticket status updated.');
    }

    public function triage(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->authorize('triage', $ticket);

        $data = $request->validate([
            'category' => ['required', 'string', Rule::in(Ticket::CATEGORIES)],
            'difficulty' => ['required', 'string', Rule::in(Ticket::DIFFICULTIES)],
        ]);

        $ticket->update($data);

        WorkActivity::record('ticketing', 'ticket_triaged', $ticket, $request->user(), $ticket->assignee, $ticket->department_id, $data);

        return back()->with('status', 'Ticket triage updated.');
    }

    public function csat(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->authorize('rateCsat', $ticket);

        abort_unless($ticket->status === Ticket::STATUS_DONE, 422, 'CSAT can only be submitted after the ticket is done.');

        // Tiket hasil sinkronisasi Trisco mobile memiliki CSAT yang diturunkan
        // otomatis dari data Trisco (satu arah, tidak ada umpan balik).
        // Input manual dinonaktifkan untuk tiket tersebut.
        abort_unless($ticket->csat_source !== 'trisco_auto', 422, 'CSAT for Trisco-synced tickets is derived automatically and cannot be changed manually.');

        $data = $request->validate([
            'csat' => ['required', 'integer', 'between:1,5'],
        ]);

        $ticket->update(['csat' => $data['csat'], 'csat_source' => 'manual']);

        WorkActivity::record('ticketing', 'ticket_csat_submitted', $ticket, $request->user(), $ticket->assignee, $ticket->department_id, ['csat' => $data['csat']]);

        return back()->with('status', 'Thank you for your feedback.');
    }

    public function comment(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->authorize('comment', $ticket);

        $data = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $ticket->comments()->create([
            'user_id' => $request->user()->id,
            'body' => $data['body'],
        ]);

        if ($ticket->first_response_at === null && $request->user()->id !== $ticket->requester_id) {
            $ticket->update(['first_response_at' => now()]);
        }

        WorkActivity::record('ticketing', 'ticket_commented', $ticket, $request->user(), $ticket->assignee, $ticket->department_id);

        $this->notifyUsers(
            [$ticket->requester, $ticket->assignee],
            $request->user(),
            "New comment on ticket #{$ticket->id}",
            "/tickets/{$ticket->id}",
        );

        return back()->with('status', 'Comment added.');
    }

    public function reopen(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->authorize('reopen', $ticket);

        abort_unless($ticket->status === Ticket::STATUS_DONE, 422, 'Only done tickets can be reopened.');

        $ticket->update([
            'status' => Ticket::STATUS_PROGRESS,
            'hold_reason' => null,
            'done_at' => null,
        ]);

        WorkActivity::record(
            'ticketing',
            'ticket_reopened',
            $ticket,
            $request->user(),
            $ticket->assignee,
            $ticket->department_id,
            ['from' => Ticket::STATUS_DONE, 'to' => Ticket::STATUS_PROGRESS],
        );

        return back()->with('status', 'Ticket reopened.');
    }

    private function notifyUsers(iterable $users, User $actor, string $title, string $href): void
    {
        collect($users)
            ->filter()
            ->unique('id')
            ->reject(fn (User $user) => $user->id === $actor->id)
            ->each(fn (User $user) => $user->notify(new TicketNotification([
                'title' => $title,
                'href' => $href,
            ])));
    }

    public function destroy(Request $request, Ticket $ticket): RedirectResponse
    {
        $this->authorize('delete', $ticket);

        DB::transaction(function () use ($request, $ticket) {
            $this->rememberDeletedTriscoTickets([$ticket]);

            WorkActivity::record('ticketing', 'ticket_deleted', $ticket, $request->user(), $ticket->assignee, $ticket->department_id);

            $ticket->delete();
        });

        return redirect()->route('tickets.index')->with('status', 'Ticket deleted.');
    }

    public function destroyMany(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $tickets = Ticket::query()->whereIn('id', $data['ids'])->get();

        foreach ($tickets as $ticket) {
            $this->authorize('delete', $ticket);
        }

        DB::transaction(function () use ($request, $tickets) {
            $this->rememberDeletedTriscoTickets($tickets);

            foreach ($tickets as $ticket) {
                WorkActivity::record('ticketing', 'ticket_deleted', $ticket, $request->user(), $ticket->assignee, $ticket->department_id);

                $ticket->delete();
            }
        });

        return redirect()
            ->route('tickets.index')
            ->with('status', $tickets->count().' ticket(s) deleted.');
    }

    /**
     * Simpan penanda agar tiket Trisco yang dihapus tidak dibuat ulang oleh sync.
     *
     * @param  iterable<int, Ticket>  $tickets
     */
    private function rememberDeletedTriscoTickets(iterable $tickets): void
    {
        $now = now();

        $rows = collect($tickets)
            ->filter(fn (Ticket $ticket) => $ticket->external_source === TriscoTicketSync::SOURCE && $ticket->external_id)
            ->map(fn (Ticket $ticket) => [
                'external_id' => (string) $ticket->external_id,
                'deleted_at' => $now,
                'created_at' => $now,
                'updated_at' => $now,
            ])
            ->values()
            ->all();

        if ($rows !== []) {
            DB::table('deleted_trisco_tickets')->insertOrIgnore($rows);
        }
    }
}
