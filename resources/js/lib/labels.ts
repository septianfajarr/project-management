export const ROLE_LABELS: Record<string, string> = {
    superuser: 'Administrator',
    manager: 'Manager',
    staff: 'Staff',
    operator: 'Operator',
    announcement: 'Announcement',
};

export const STATUS_LABELS: Record<string, string> = {
    active: 'Active',
    pending: 'Pending',
    rejected: 'Rejected',
};

export const roleLabel = (role: string | null | undefined) => (role ? (ROLE_LABELS[role] ?? role) : 'No role');

export const statusLabel = (status: string) => STATUS_LABELS[status] ?? status;
