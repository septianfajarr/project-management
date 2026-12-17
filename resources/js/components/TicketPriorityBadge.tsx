import Badge from './ui/Badge';

type Tone = 'neutral' | 'warning' | 'danger' | 'brand';

const TONES: Record<string, Tone> = {
    Low: 'neutral',
    Medium: 'warning',
    High: 'danger',
};

export default function TicketPriorityBadge({ priority }: { priority: string }) {
    return <Badge tone={TONES[priority] ?? 'brand'}>{priority}</Badge>;
}
