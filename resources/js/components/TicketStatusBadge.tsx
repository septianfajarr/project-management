import Badge from './ui/Badge';

type Tone = 'info' | 'warning' | 'danger' | 'success' | 'brand';

const TONES: Record<string, Tone> = {
    Request: 'info',
    Progress: 'warning',
    Hold: 'danger',
    Done: 'success',
};

const LABELS: Record<string, string> = {
    Progress: 'In Progress',
};

export default function TicketStatusBadge({ status }: { status: string }) {
    return <Badge tone={TONES[status] ?? 'brand'}>{LABELS[status] ?? status}</Badge>;
}
