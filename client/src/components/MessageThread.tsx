import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../api';
import type { Message } from '../api';
import { useAuth } from '../auth/AuthContext';
import { formatDate } from '../format';

type Props = { ticketId: number; closed: boolean };

export default function MessageThread({ ticketId, closed }: Props) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => api<Message[]>(`/tickets/${ticketId}/messages`).then(setMessages).catch((e) => setError(e.message)),
    [ticketId],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function send(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api(`/tickets/${ticketId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body, isInternal: internal }),
      });
      setBody('');
      setInternal(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h3>Conversation</h3>
      {messages.length === 0 && <p className="muted">No messages yet.</p>}
      {messages.map((m) => (
        <div key={m.id} className={m.isInternal ? 'msg internal' : 'msg'}>
          <div className="muted">
            {m.author?.name} &middot; {formatDate(m.createdAt)}
            {m.isInternal && <span className="badge">Internal note</span>}
          </div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{m.body}</div>
        </div>
      ))}

      {closed ? (
        <p className="muted">This ticket is closed.</p>
      ) : (
        <form onSubmit={send}>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="Write a reply..." required />
          {user?.role === 'support' && (
            <label className="check">
              <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
              Internal note (hidden from the client)
            </label>
          )}
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={busy || !body.trim()}>{busy ? 'Sending...' : 'Send'}</button>
        </form>
      )}
    </section>
  );
}