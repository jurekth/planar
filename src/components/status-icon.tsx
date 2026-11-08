import { Ban, Check, Circle, CircleDashed, CircleDot, Clock3, LoaderCircle, Pause, X } from 'lucide-react';
export type PipelineStatus = 'backlog' | 'queued' | 'running' | 'review' | 'blocked' | 'failed' | 'verified' | 'done' | 'canceled';
const icons = { backlog: CircleDashed, queued: Circle, running: CircleDot, review: Clock3, blocked: Pause, failed: X, verified: Check, done: Check, canceled: Ban };
export function StatusIcon({ status, label, spinning = false }: { status: PipelineStatus; label?: string; spinning?: boolean }) {
  const Icon = spinning ? LoaderCircle : icons[status];
  return <span className="status-icon" style={{ color: `var(--status-${status})` }} role="img" aria-label={label || status}><Icon className={spinning ? 'animate-spin' : ''} aria-hidden="true" /></span>;
}
