import type { SlaFlag, TimerInfo } from '../api';
import { formatDuration } from '../format';
import { useNow } from '../hooks/useNow';
import { flagLabel } from '../sla';

export function SlaFlagPill({ flag }: { flag: SlaFlag }) {
  return <span className={`sla ${flag.toLowerCase()}`}>{flagLabel[flag]}</span>;
}

export default function SlaBadge({ title, timer }: { title: string; timer: TimerInfo }) {
  const now = useNow();
  const due = new Date(timer.dueAt).getTime();

  let detail: string;
  if (timer.completedAt) {
    const done = new Date(timer.completedAt).getTime();
    detail = done <= due ? `done ${formatDuration(due - done)} early` : `done ${formatDuration(done - due)} late`;
  } else if (now > due) {
    detail = `${formatDuration(now - due)} overdue`;
  } else {
    detail = `due in ${formatDuration(due - now)}`;
  }

  return (
    <span className="sla-item">
      <span className="muted">{title}</span> <SlaFlagPill flag={timer.flag} /> <span className="muted">{detail}</span>
    </span>
  );
}