export type DashboardCheckpoint = {
    key: string;
    label: string;
    value: number | null;
};

export type DashboardActivity = {
    range: { from: string; to: string };
    taskStatusCounts: Record<string, number>;
    ticketStatusCounts: Record<string, number>;
    weekly: Array<{ label: string; tasks: number; tickets: number }>;
    checkpoints: DashboardCheckpoint[];
    reopened: { tasks: number; tickets: number };
    completedTasks: number;
    doneTickets: number;
    averageResolutionHours: number | null;
    resolutionTargetHours: number;
    throughputTarget: number;
};
