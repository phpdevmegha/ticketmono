import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Ticket } from '../api';

export default function CreateTicketPage() {
  const navigate = useNavigate();
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const ticket = await api<Ticket>('/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, description, priority }),
      });
      navigate(`/tickets/${ticket.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create ticket');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h2>New ticket</h2>
      <form onSubmit={onSubmit}>
        <label>Subject
          <input value={subject} onChange={(e) => setSubject(e.target.value)} minLength={5} maxLength={150} required />
        </label>
        <label>Description
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} minLength={10} rows={5} required />
        </label>
        <label>Priority
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="CRITICAL">Critical</option>
          </select>
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Create ticket'}</button>
      </form>
    </div>
  );
}