<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProjectTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_projects(): void
    {
        $this->get('/projects')->assertRedirect(route('login'));
    }

    public function test_any_authenticated_user_can_create_a_project(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);

        $this->actingAs($staff)
            ->post('/projects', ['name' => 'Project A', 'description' => 'Desc'])
            ->assertRedirect();

        $project = Project::firstOrFail();

        $this->assertSame($department->id, $project->department_id);
        $this->assertSame($staff->id, $project->creator_id);
        $this->assertDatabaseHas('work_activities', [
            'module' => 'project',
            'event' => 'project_created',
            'subject_id' => $project->id,
        ]);
    }

    public function test_manager_can_update_and_delete_projects_in_their_department(): void
    {
        $department = Department::create(['name' => 'IT']);
        $otherDepartment = Department::create(['name' => 'Finance']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $otherManager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $otherDepartment->id]);
        $project = $this->project($manager, $department);

        $this->actingAs($otherManager)
            ->patch("/projects/{$project->id}", ['name' => 'Nope', 'status' => Project::STATUS_ACTIVE])
            ->assertForbidden();

        $this->actingAs($manager)
            ->patch("/projects/{$project->id}", ['name' => 'Updated', 'status' => Project::STATUS_COMPLETED])
            ->assertRedirect();

        $this->assertSame('Updated', $project->refresh()->name);
        $this->assertSame(Project::STATUS_COMPLETED, $project->status);
        $this->assertNotNull($project->completed_at);

        $this->actingAs($manager)->delete("/projects/{$project->id}")->assertRedirect(route('projects.index'));
        $this->assertDatabaseMissing('projects', ['id' => $project->id]);
    }

    public function test_staff_cannot_delete_a_project(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $project = $this->project($staff, $department);

        $this->actingAs($staff)->delete("/projects/{$project->id}")->assertForbidden();
    }

    public function test_operator_can_edit_only_their_own_project(): void
    {
        $department = Department::create(['name' => 'IT']);
        $operator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $otherOperator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $own = $this->project($operator, $department);
        $other = $this->project($otherOperator, $department);

        $this->actingAs($operator)
            ->patch("/projects/{$other->id}", ['name' => 'Nope', 'status' => Project::STATUS_ACTIVE])
            ->assertForbidden();

        $this->actingAs($operator)
            ->patch("/projects/{$own->id}", ['name' => 'Mine', 'status' => Project::STATUS_ACTIVE])
            ->assertRedirect();

        $this->assertSame('Mine', $own->refresh()->name);
    }

    public function test_operator_can_create_tasks_only_in_their_own_project(): void
    {
        $department = Department::create(['name' => 'IT']);
        $operator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $otherOperator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $own = $this->project($operator, $department);
        $other = $this->project($otherOperator, $department);

        $this->actingAs($operator)
            ->post("/projects/{$own->id}/tasks", ['title' => 'My task'])
            ->assertRedirect();

        $this->actingAs($operator)
            ->post("/projects/{$other->id}/tasks", ['title' => 'Not mine'])
            ->assertForbidden();
    }

    public function test_staff_cannot_edit_a_task_assigned_to_another_user(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $otherStaff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $operator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $project = $this->project($staff, $department);
        $task = $this->task($project, $staff, ['assignee_id' => $operator->id]);

        $this->actingAs($otherStaff)
            ->patch("/projects/{$project->id}/tasks/{$task->id}", ['title' => 'Nope'])
            ->assertForbidden();

        $this->actingAs($operator)
            ->patch("/projects/{$project->id}/tasks/{$task->id}", ['title' => 'Assigned work'])
            ->assertRedirect();

        $this->assertSame('Assigned work', $task->refresh()->title);
    }

    public function test_task_assignment_follows_role_rules_and_rolls_back_on_failure(): void
    {
        $department = Department::create(['name' => 'IT']);
        $staff = User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $department->id]);
        $operator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $otherOperator = User::factory()->create(['role' => User::ROLE_OPERATOR, 'department_id' => $department->id]);
        $project = $this->project($staff, $department);
        $task = $this->task($project, $staff, ['title' => 'Original']);

        $this->actingAs($staff)
            ->patch("/projects/{$project->id}/tasks/{$task->id}", [
                'title' => 'Changed',
                'assignee_id' => $staff->id,
            ])
            ->assertSessionHasErrors('assignee_id');

        $this->assertSame('Original', $task->refresh()->title);

        $this->actingAs($staff)
            ->patch("/projects/{$project->id}/tasks/{$task->id}", [
                'title' => 'Original',
                'assignee_id' => $operator->id,
            ])
            ->assertRedirect();

        $this->assertSame($operator->id, $task->refresh()->assignee_id);

        $this->actingAs($operator)
            ->patch("/projects/{$project->id}/tasks/{$task->id}", [
                'title' => 'Hijacked',
                'assignee_id' => $otherOperator->id,
            ])
            ->assertForbidden();

        $this->assertSame('Original', $task->refresh()->title);
    }

    public function test_task_status_done_sets_completed_at(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $department->id]);
        $project = $this->project($manager, $department);
        $task = $this->task($project, $manager);

        $this->actingAs($manager)
            ->patch("/projects/{$project->id}/tasks/{$task->id}", [
                'title' => $task->title,
                'status' => Task::STATUS_DONE,
            ])
            ->assertRedirect();

        $this->assertSame(Task::STATUS_DONE, $task->refresh()->status);
        $this->assertNotNull($task->completed_at);
    }

    private function project(User $creator, Department $department, array $overrides = []): Project
    {
        return Project::create([
            'name' => 'Project One',
            'description' => 'Description',
            'status' => Project::STATUS_ACTIVE,
            'department_id' => $department->id,
            'creator_id' => $creator->id,
            ...$overrides,
        ]);
    }

    private function task(Project $project, User $creator, array $overrides = []): Task
    {
        return $project->tasks()->create([
            'title' => 'Task One',
            'description' => 'Description',
            'status' => Task::STATUS_TODO,
            'creator_id' => $creator->id,
            ...$overrides,
        ]);
    }
}
