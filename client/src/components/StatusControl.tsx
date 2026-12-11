import { useState } from 'react';
import { api } from '../api';
import type { Ticket } from '../api';
import { label } from '../format';

type Props = { ticket: Ticket; onChanged: () => void };

export default function StatusControl({ ticket, onChanged }: Props) {
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const options = ticket.nextStatuses ?? [];

  if (options.length === 0) return null; // the server says this user cannot change the status

  async function save() {
    if (!next) return;
    setBusy(true);
    setError('');
    try {
      await api(`/tickets/${ticket.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      setNext('');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change status');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline">
      <select value={next} onChange={(e) => setNext(e.target.value)}>
        <option value="">Change status...</option>
        {options.map((s) => (
          <option key={s} value={s}>{label(s)}</option>
        ))}
      </select>
      <button onClick={save} disabled={!next || busy}>Update</button>
      {error && <span className="error">{error}</span>}
    </div>
  );
}