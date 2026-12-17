import Badge from './ui/Badge';

type Tone = 'neutral' | 'info' | 'warning' | 'success' | 'brand';

const TONES: Record<string, Tone> = {
    Planning: 'neutral',
    Active: 'info',
    'On Hold': 'warning',
    Completed: 'success',
};

export default function ProjectStatusBadge({ status }: { status: string }) {
    return <Badge tone={TONES[status] ?? 'brand'}>{status}</Badge>;
}
