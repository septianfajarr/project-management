<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Project;
use App\Models\Task;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_dashboard_includes_only_their_own_activity(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $otherStaff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $project = $this->project($staff, $department);

        $this->task($project, $staff, ['status' => Task::STATUS_TODO]);
        $this->task($project, $staff, [
            'status' => Task::STATUS_DONE,
            'due_date' => now()->addDay()->toDateString(),
            'completed_at' => now(),
        ]);
        $this->task($project, $otherStaff, ['status' => Task::STATUS_TODO]);
        $this->ticket($staff, $department, Ticket::STATUS_REQUEST);
        $this->ticket($otherStaff, $department, Ticket::STATUS_PROGRESS);

        $this->actingAs($staff)
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Home')
                ->where('summary.personal.activity.taskStatusCounts.Todo', 1)
                ->where('summary.personal.activity.taskStatusCounts.Done', 1)
                ->where('summary.personal.activity.taskStatusCounts.Review', 0)
                ->where('summary.personal.activity.ticketStatusCounts.Request', 1)
                ->where('summary.personal.activity.ticketStatusCounts.Progress', 0)
                ->has('summary.personal.activity.weekly', 8)
                ->has('summary.personal.activity.checkpoints', 4)
                ->missing('summary.personal.activity.score'));
    }

    public function test_operator_dashboard_reports_their_own_work_week_by_week(): void
    {
        $department = Department::create(['name' => 'IT']);
        $operator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $project = $this->project($operator, $department);

        $this->task($project, $operator, [
            'status' => Task::STATUS_DONE,
            'completed_at' => now(),
        ]);
        $this->ticket($operator, $department, Ticket::STATUS_DONE);

        $this->actingAs($operator)
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.personal.activity.weekly.7.tasks', 1)
                ->where('summary.personal.activity.weekly.7.tickets', 1)
                ->where('summary.personal.activity.weekly.0.tasks', 0)
                ->where('summary.personal.activity.completedTasks', 1)
                ->where('summary.personal.activity.doneTickets', 1));
    }

    public function test_manager_and_superuser_dashboards_do_not_include_personal_activity(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $superuser = User::factory()->superuser()->create();

        foreach ([$manager, $superuser] as $viewer) {
            $this->actingAs($viewer)
                ->get('/')
                ->assertInertia(fn (Assert $page) => $page
                    ->component('Home')
                    ->where('summary.personal.activity', null));
        }
    }

    public function test_checkpoints_reflect_on_time_completion_resolution_and_throughput(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $project = $this->project($staff, $department);

        $this->task($project, $staff, [
            'status' => Task::STATUS_DONE,
            'due_date' => now()->addDay()->toDateString(),
            'completed_at' => now(),
        ]);
        $this->task($project, $staff, [
            'status' => Task::STATUS_TODO,
            'due_date' => now()->subDay()->toDateString(),
        ]);
        $doneTicket = $this->ticket($staff, $department, Ticket::STATUS_DONE);
        $doneTicket->forceFill(['created_at' => now()->subHours(24)])->save();

        $this->actingAs($staff)
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.personal.activity.checkpoints.0.key', 'on_time')
                ->where('summary.personal.activity.checkpoints.0.value', 100)
                ->where('summary.personal.activity.checkpoints.1.key', 'completion')
                ->where('summary.personal.activity.checkpoints.1.value', 50)
                ->where('summary.personal.activity.checkpoints.2.key', 'resolution')
                ->where('summary.personal.activity.checkpoints.2.value', 100)
                ->where('summary.personal.activity.checkpoints.3.key', 'throughput')
                ->where('summary.personal.activity.checkpoints.3.value', 10)
                ->where('summary.personal.activity.averageResolutionHours', 24));
    }

    public function test_daily_ticket_performance_is_scoped_by_role(): void
    {
        $it = Department::create(['name' => 'IT']);
        $qa = Department::create(['name' => 'Quality Assurance']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $it->id]);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $it->id]);
        $other = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $qa->id]);
        $superuser = User::factory()->superuser()->create();

        $this->ticket($staff, $it, Ticket::STATUS_DONE);
        $this->ticket($other, $qa, Ticket::STATUS_DONE);
        $this->ticket($staff, $it, Ticket::STATUS_REQUEST);

        // Index 6 adalah hari ini (Asia/Jakarta).
        $this->actingAs($superuser)
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.dailyTickets.6.done', 2)
                ->where('summary.dailyTickets.6.created', 3)
                ->where('summary.dailyScope', 'All departments'));

        $this->actingAs($manager)
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.dailyTickets.6.done', 1)
                ->where('summary.dailyTickets.6.created', 2)
                ->where('summary.dailyScope', 'IT'));

        $this->actingAs($staff)
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.dailyTickets.6.done', 1)
                ->where('summary.dailyTickets.6.created', 2)
                ->where('summary.dailyScope', 'Your tickets'));
    }

    public function test_superuser_dashboard_lists_pending_registrations(): void
    {
        $department = Department::create(['name' => 'IT']);
        $superuser = User::factory()->superuser()->create();
        User::factory()->pending()->create([
            'name' => 'Pending User',
            'username' => 'pending.user',
            'department_id' => $department->id,
        ]);

        $this->actingAs($superuser)
            ->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.admin.pendingRegistrationsList.0.username', 'pending.user')
                ->where('summary.admin.pendingRegistrationsList.0.department', 'IT'));
    }

    private function project(User $creator, Department $department): Project
    {
        return Project::create([
            'name' => 'Project',
            'status' => Project::STATUS_ACTIVE,
            'department_id' => $department->id,
            'creator_id' => $creator->id,
        ]);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function task(Project $project, User $assignee, array $attributes = []): Task
    {
        return $project->tasks()->create(array_merge([
            'title' => 'Task',
            'status' => Task::STATUS_TODO,
            'creator_id' => $assignee->id,
            'assignee_id' => $assignee->id,
        ], $attributes));
    }

    private function ticket(User $assignee, Department $department, string $status): Ticket
    {
        return Ticket::create([
            'subject' => 'Ticket',
            'description' => 'Ticket description.',
            'status' => $status,
            'priority' => Ticket::PRIORITY_MEDIUM,
            'requester_id' => $assignee->id,
            'assignee_id' => $assignee->id,
            'department_id' => $department->id,
            'done_at' => $status === Ticket::STATUS_DONE ? now() : null,
        ]);
    }
}
