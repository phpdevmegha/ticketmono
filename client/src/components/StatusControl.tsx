import { useState } from 'react';
import { api } from '../api';
import type { Ticket } from '../api';
import { useAuth } from '../auth/AuthContext';
import { label } from '../format';

type Props = { ticket: Ticket; onChanged: () => void };

export default function StatusControl({ ticket, onChanged }: Props) {
  const { user } = useAuth();
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const options = ticket.permissions?.nextStatuses ?? [];

  if (options.length === 0) return null; // the server says this user has no status action here

  async function change(status: string) {
    setBusy(true);
    setError('');
    try {
      await api(`/tickets/${ticket.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNext('');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change status');
    } finally {
      setBusy(false);
    }
  }

  if (user?.role === 'CLIENT') {
    return (
      <div className="inline">
        <strong>Is your problem fixed?</strong>
        <button onClick={() => change('CLOSED')} disabled={busy}>Yes, close the ticket</button>
        <button className="secondary" onClick={() => change('IN_PROGRESS')} disabled={busy}>No, reopen it</button>
        {error && <span className="error">{error}</span>}
      </div>
    );
  }

  return (
    <div className="inline">
      <select value={next} onChange={(e) => setNext(e.target.value)}>
        <option value="">Change status...</option>
        {options.map((s) => (
          <option key={s} value={s}>{label(s)}</option>
        ))}
      </select>
      <button onClick={() => change(next)} disabled={!next || busy}>Update</button>
      {error && <span className="error">{error}</span>}
    </div>
  );
}