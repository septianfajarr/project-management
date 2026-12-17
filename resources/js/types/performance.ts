export type PerformanceUser = {
    id: number;
    name: string;
    username: string;
    department: string | null;
    score: number | null;
    sample: number;
    projectScore: number | null;
    ticketScore: number | null;
    completedTasks: number;
    onTimeTasks: number;
    overdueTasks: number;
    reopenedTasks: number;
    doneTickets: number;
    averageResolutionHours: number | null;
    openTickets: number;
    reopenedTickets: number;
};

export type PerformanceSummary = {
    period: string;
    from: string;
    to: string;
    scope: string;
    score: number | null;
    sample: number;
    projectScore: number | null;
    ticketScore: number | null;
    users: PerformanceUser[];
};
