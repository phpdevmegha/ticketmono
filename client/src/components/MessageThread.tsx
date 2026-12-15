import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { api, downloadAttachment, uploadFile } from '../api';
import type { Attachment, Message } from '../api';
import { useAuth } from '../auth/AuthContext';
import { formatDate, formatSize } from '../format';

type Props = { ticketId: number; closed: boolean; canInternal: boolean; onChanged?: () => void };

export default function MessageThread({ ticketId, closed, canInternal, onChanged }: Props) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [msgs, atts] = await Promise.all([
        api<Message[]>(`/tickets/${ticketId}/messages`),
        api<Attachment[]>(`/tickets/${ticketId}/attachments`),
      ]);
      setMessages(msgs);
      setAttachments(atts);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load messages');
    }
  }, [ticketId]);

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
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message');
    } finally {
      setBusy(false);
    }
  }

  async function attachToMessage(messageId: number, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      await uploadFile(`/tickets/${ticketId}/attachments`, file, messageId);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    }
  }

  async function removeAttachment(attachmentId: number) {
    if (!window.confirm('Remove this attachment?')) return;
    setError('');
    try {
      await api(`/tickets/${ticketId}/attachments/${attachmentId}`, { method: 'DELETE' });
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove attachment');
    }
  }

  function canRemove(a: Attachment) {
    return user?.role === 'SUPPORT' || a.uploadedById === user?.id;
  }

  const byMessage = (messageId: number) => attachments.filter((a) => a.messageId === messageId);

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

          {byMessage(m.id).map((a) => (
            <div key={a.id} className="file" style={{ marginTop: 6, display: 'flex', gap: 8, alignItems: 'center' }}>
              <button type="button" className="link" onClick={() => downloadAttachment(ticketId, a).catch((err) => setError(err.message))}>
                {a.originalName}
              </button>
              <span className="muted">{formatSize(a.sizeBytes)}</span>
              {canRemove(a) && (
                <button type="button" className="secondary" onClick={() => removeAttachment(a.id)}>Remove</button>
              )}
            </div>
          ))}

          {!closed && (
            <div style={{ marginTop: 6 }}>
              <label className="muted" style={{ cursor: 'pointer' }}>
                Attach file
                <input type="file" hidden onChange={(e) => attachToMessage(m.id, e)} />
              </label>
            </div>
          )}
        </div>
      ))}

      {closed ? (
        <p className="muted">This ticket is closed.</p>
      ) : (
        <form onSubmit={send}>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="Write a reply..." required />
          {canInternal && (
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
