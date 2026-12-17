<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Project;
use App\Models\Task;
use App\Models\Ticket;
use App\Models\User;
use App\Services\PerformanceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PerformanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_and_operators_cannot_access_performance(): void
    {
        foreach ([User::ROLE_STAFF, User::ROLE_OPERATOR] as $role) {
            $user = User::factory()->create(['role' => $role]);

            $this->actingAs($user)->get('/performance')->assertForbidden();
        }
    }

    public function test_manager_and_superuser_can_access_performance(): void
    {
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER]);
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($manager)->get('/performance')->assertOk();
        $this->actingAs($superuser)->get('/performance')->assertOk();
    }

    public function test_score_combines_project_and_ticket_samples(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);

        $this->completedTask($staff, $manager, $department);
        $this->completedTask($staff, $manager, $department);
        $this->doneTicket($staff, $department);

        $summary = app(PerformanceService::class)->summaryFor($manager, 'monthly');
        $row = $summary['users'][0];

        $this->assertNotNull($summary['score']);
        $this->assertSame(3, $summary['sample']);
        $this->assertSame(100, $summary['projectScore']);
        $this->assertGreaterThan(0, $summary['ticketScore']);
        $this->assertSame(3, $row['sample']);
        $this->assertNotNull($row['score']);
    }

    public function test_insufficient_sample_returns_no_score(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);

        $this->completedTask($staff, $manager, $department);

        $summary = app(PerformanceService::class)->summaryFor($manager, 'monthly');

        $this->assertNull($summary['score']);
        $this->assertNull($summary['users'][0]['score']);
    }

    public function test_manager_scope_only_includes_their_department(): void
    {
        $own = Department::create(['name' => 'Quality Assurance']);
        $other = Department::create(['name' => 'Production']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $own->id]);
        $ownStaff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $own->id]);
        $otherStaff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $other->id]);
        $superuser = User::factory()->superuser()->create();

        $this->completedTask($ownStaff, $manager, $own);
        $this->completedTask($otherStaff, $superuser, $other);

        $managerSummary = app(PerformanceService::class)->summaryFor($manager, 'monthly');
        $superuserSummary = app(PerformanceService::class)->summaryFor($superuser, 'monthly');

        $this->assertSame([$ownStaff->id], array_column($managerSummary['users'], 'id'));
        $this->assertCount(2, $superuserSummary['users']);
    }

    private function completedTask(User $assignee, User $creator, Department $department): Task
    {
        $project = Project::create([
            'name' => 'Project',
            'status' => Project::STATUS_ACTIVE,
            'department_id' => $department->id,
            'creator_id' => $creator->id,
        ]);

        return $project->tasks()->create([
            'title' => 'Completed task',
            'status' => Task::STATUS_DONE,
            'creator_id' => $creator->id,
            'assignee_id' => $assignee->id,
            'due_date' => now()->addDay()->toDateString(),
            'completed_at' => now(),
        ]);
    }

    private function doneTicket(User $assignee, Department $department): Ticket
    {
        $ticket = Ticket::create([
            'subject' => 'Done ticket',
            'description' => 'Done.',
            'status' => Ticket::STATUS_DONE,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $assignee->id,
            'assignee_id' => $assignee->id,
            'department_id' => $department->id,
            'done_at' => now(),
        ]);

        $ticket->forceFill(['created_at' => now()->subHours(24)])->save();

        return $ticket;
    }
}
