import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import type { Ticket } from '../api';
import { formatDate, label, ticketCode } from '../format';

export default function TicketDetailPage() {
  const { id } = useParams();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Ticket>(`/tickets/${id}`).then(setTicket).catch((err) => setError(err.message));
  }, [id]);

  if (error) return <><p className="error">{error}</p><Link to="/tickets">Back to tickets</Link></>;
  if (!ticket) return <p>Loading...</p>;

  return (
    <div className="card">
      <Link to="/tickets">&larr; Back</Link>
      <h2>{ticketCode(ticket.id)}: {ticket.subject}</h2>
      <p>{label(ticket.status)} &middot; {label(ticket.priority)} priority</p>
      <p>Created by {ticket.createdBy?.name} on {formatDate(ticket.createdAt)}</p>
      <p style={{ whiteSpace: 'pre-wrap' }}>{ticket.description}</p>
    </div>
  );
}