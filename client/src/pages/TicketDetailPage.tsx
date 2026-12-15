import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, deleteAttachment, downloadAttachment, uploadFile } from '../api';
import type { Attachment, Ticket } from '../api';
import { useAuth } from '../auth/AuthContext';
import { formatDate, formatSize, label, ticketCode } from '../format';
import StatusControl from '../components/StatusControl';
import AssignControl from '../components/AssignControl';
import MessageThread from '../components/MessageThread';
import HistoryList from '../components/HistoryList';
import SlaBadge from '../components/SlaBadge';

export default function TicketDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadTicket = useCallback(
    () => api<Ticket>(`/tickets/${id}`).then(setTicket).catch((err) => setError(err.message)),
    [id],
  );

  const loadAttachments = useCallback(
    () => api<Attachment[]>(`/tickets/${id}/attachments`).then(setAttachments).catch(() => setAttachments([])),
    [id],
  );

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  useEffect(() => {
    loadAttachments();
  }, [loadAttachments]);

  if (error) return <><p className="error">{error}</p><Link to="/tickets">Back to tickets</Link></>;
  if (!ticket) return <p>Loading...</p>;

  const refresh = () => {
    loadTicket();
    loadAttachments();
    setRefreshKey((k) => k + 1);
  };

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      await uploadFile(`/tickets/${id}/attachments`, file);
      await loadAttachments();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAttachment(fileId: number) {
    if (!window.confirm('Remove this attachment?')) return;
    setUploadError('');
    try {
      await deleteAttachment(`/tickets/${id}/attachments/${fileId}`);
      await loadAttachments();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  const canRemove = (a: Attachment) => user?.role === 'SUPPORT' || a.uploadedById === user?.id;
  const ticketLevel = attachments.filter((a) => a.messageId == null);

  return (
    <div className="card stack">
      <Link to="/tickets">&larr; Back</Link>
      <h2>{ticketCode(ticket.id)}: {ticket.subject}</h2>
      <p>
        <span className="badge">{label(ticket.status)}</span> {label(ticket.priority)} priority
      </p>
      <p className="muted">
        Created by {ticket.createdBy?.name} on {formatDate(ticket.createdAt)}
        {' '}&middot; Assigned to {ticket.assignee?.name ?? 'nobody yet'}
      </p>
      {ticket.sla && (
        <div className="inline">
          <SlaBadge title="First response" timer={ticket.sla.response} />
          <SlaBadge title="Resolution" timer={ticket.sla.resolution} />
        </div>
      )}
      <StatusControl ticket={ticket} onChanged={refresh} />
      <AssignControl ticket={ticket} onChanged={refresh} />
      <p style={{ whiteSpace: 'pre-wrap' }}>{ticket.description}</p>

      <section>
        <h3>Attachments</h3>
        {ticketLevel.length === 0 && <p className="muted">No ticket-level attachments.</p>}
        {ticketLevel.length > 0 && (
          <ul>
            {ticketLevel.map((a) => (
              <li key={a.id} style={{ marginBottom: 6 }}>
                <button type="button" className="link" onClick={() => downloadAttachment(ticket.id, a).catch((err) => setUploadError(err.message))}>
                  {a.originalName}
                </button>
                <span className="muted"> ({formatSize(a.sizeBytes)}, {a.uploadedBy?.name ?? 'Unknown'}, {formatDate(a.createdAt)})</span>
                {canRemove(a) && (
                  <button type="button" className="secondary" style={{ marginLeft: 8 }} onClick={() => handleDeleteAttachment(a.id)}>Remove</button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 8 }}>
          <input type="file" onChange={handleUpload} disabled={uploading} />
          {uploading && <span className="muted"> Uploading...</span>}
        </div>
        {uploadError && <p className="error">{uploadError}</p>}
        <p className="muted" style={{ marginTop: 8 }}>
          Attachments linked to a specific message appear under that message in the conversation.
        </p>
      </section>

      <MessageThread
        ticketId={ticket.id}
        closed={ticket.status === 'CLOSED'}
        canInternal={ticket.permissions?.canAddInternalNote ?? false}
        onChanged={refresh}
      />
      <HistoryList ticketId={ticket.id} refreshKey={refreshKey} />
    </div>
  );
}
