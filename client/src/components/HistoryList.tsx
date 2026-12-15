import { useEffect, useState } from 'react';
import { api } from '../api';
import type { HistoryEntry } from '../api';
import { formatDate, label } from '../format';

function describe(h: HistoryEntry) {
  if (h.action === 'created') return 'created the ticket';
  if (h.action === 'status_changed') {
    return `changed status from ${label(h.fromValue ?? '')} to ${label(h.toValue ?? '')}`;
  }
  if (h.action === 'assigned') {
    return h.toValue ? `assigned the ticket to ${h.toValue}` : `removed the assignee (${h.fromValue})`;
  }
  if (h.action === 'attachment_added') return `attached ${h.toValue}`;
  if (h.action === 'attachment_removed') return `removed the attachment ${h.fromValue}`;
  return h.action;
}

export default function HistoryList({ ticketId, refreshKey }: { ticketId: number; refreshKey: number }) {
  const [items, setItems] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    api<HistoryEntry[]>(`/tickets/${ticketId}/history`).then(setItems).catch(() => setItems([]));
  }, [ticketId, refreshKey]);

  return (
    <section>
      <h3>History</h3>
      <ul className="history">
        {items.map((h) => (
          <li key={h.id}>
            <strong>{h.actor?.name}</strong> {describe(h)}
            <span className="muted"> &middot; {formatDate(h.createdAt)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}