import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Ticket } from '../api';

type Agent = { id: string; name: string };
type Props = { ticket: Ticket; onChanged: () => void };

export default function AssignControl({ ticket, onChanged }: Props) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState('');
  const canAssign = ticket.permissions?.canAssign ?? false;

  useEffect(() => {
    if (!canAssign) return;
    api<Agent[]>('/users/agents').then(setAgents).catch(() => setAgents([]));
  }, [canAssign]);

  if (!canAssign) return null;

  async function assign(value: string) {
    setError('');
    try {
      await api(`/tickets/${ticket.id}/assignee`, {
        method: 'PATCH',
        body: JSON.stringify({ assigneeId: value || null }),
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign');
    }
  }

  return (
    <div className="inline">
      <label className="check">
        Assignee
        <select value={ticket.assigneeId ?? ''} onChange={(e) => assign(e.target.value)}>
          <option value="">Unassigned</option>
          {agents
            .filter((a) => a.id !== ticket.createdById)
            .map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
        </select>
      </label>
      {error && <span className="error">{error}</span>}
    </div>
  );
}