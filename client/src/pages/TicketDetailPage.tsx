import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, deleteAttachment, downloadFile, uploadFile } from '../api';
import type { Attachment, Ticket } from '../api';
import { formatDate, label, ticketCode } from '../format';
import StatusControl from '../components/StatusControl';
import AssignControl from '../components/AssignControl';
import MessageThread from '../components/MessageThread';
import HistoryList from '../components/HistoryList';

export default function TicketDetailPage() {
  const { id } = useParams();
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
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      await uploadFile(`/tickets/${id}/attachments`, file);
      await loadAttachments();
      e.target.value = '';
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAttachment(fileId: number) {
    setUploadError('');
    try {
      await deleteAttachment(`/tickets/${id}/attachments/${fileId}`);
      await loadAttachments();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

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
      <StatusControl ticket={ticket} onChanged={refresh} />
      <AssignControl ticket={ticket} onChanged={refresh} />
      <p style={{ whiteSpace: 'pre-wrap' }}>{ticket.description}</p>

      <section>
        <h3>Attachments</h3>
        {attachments.length === 0 && <p className="muted">No attachments.</p>}
        {attachments.length > 0 && (
          <ul>
            {attachments.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="link"
                  onClick={() => downloadFile(`/tickets/${ticket.id}/attachments/${a.id}`, a.originalName).catch((err) => setUploadError(err.message))}
                >
                  {a.originalName}
                </button>
                <span className="muted"> ({Math.ceil(a.sizeBytes / 1024)} KB, {a.uploadedBy?.name ?? 'Unknown'}, {formatDate(a.createdAt)})</span>
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 8 }}>
          <input type="file" onChange={handleUpload} disabled={uploading} />
          {uploading && <span className="muted"> Uploading...</span>}
        </div>
        {uploadError && <p className="error">{uploadError}</p>}
      </section>

      <MessageThread
        ticketId={ticket.id}
        closed={ticket.status === 'CLOSED'}
        canInternal={ticket.permissions?.canAddInternalNote ?? false}
      />
      <HistoryList ticketId={ticket.id} refreshKey={refreshKey} />
    </div>
  );
}