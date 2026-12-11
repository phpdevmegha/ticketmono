import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import type { Ticket } from '../api';
import { formatDate, label, ticketCode } from '../format';
import StatusControl from '../components/StatusControl';
import AssignControl from '../components/AssignControl';
import MessageThread from '../components/MessageThread';
import HistoryList from '../components/HistoryList';

export default function TicketDetailPage() {
  const { id } = useParams();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const loadTicket = useCallback(
    () => api<Ticket>(`/tickets/${id}`).then(setTicket).catch((err) => setError(err.message)),
    [id],
  );

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  if (error) return <><p className="error">{error}</p><Link to="/tickets">Back to tickets</Link></>;
  if (!ticket) return <p>Loading...</p>;

  const refresh = () => {
    loadTicket();
    setRefreshKey((k) => k + 1);
  };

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
      <MessageThread
        ticketId={ticket.id}
        closed={ticket.status === 'CLOSED'}
        canInternal={ticket.permissions?.canAddInternalNote ?? false}
      />
      <HistoryList ticketId={ticket.id} refreshKey={refreshKey} />
    </div>
  );
}