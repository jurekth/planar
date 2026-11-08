import type { Origin } from '@/types/workspace';
export function OriginBadge({origin}:{origin:Origin}){return <span className="origin-badge" title={origin.summary}>{origin.kind==='human'?'Human':origin.kind==='schedule'?'Scheduled':origin.kind==='event'?'Event':'Automation'} · {origin.summary}</span>}
