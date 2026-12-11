import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { Ticket } from '../api';
import { useAuth } from '../auth/AuthContext';
import { formatDate, label, ticketCode } from '../format';

export default function TicketListPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Ticket[]>('/tickets')
      .then(setTickets)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="row">
        <h2>{user?.role === 'CLIENT' ? 'My tickets' : 'All tickets'}</h2>
        <Link to="/tickets/new" className="button">New ticket</Link>
      </div>

      {loading && <p>Loading...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !error && tickets.length === 0 && <p>No tickets yet.</p>}

      {tickets.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Subject</th><th>Priority</th><th>Status</th>
              {user?.role === 'SUPPORT' && <th>Assigned to</th>}
              {user?.role === 'SUPPORT' && <th>Created by</th>}
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id}>
                <td>{ticketCode(t.id)}</td>
                <td><Link to={`/tickets/${t.id}`}>{t.subject}</Link></td>
                <td>{label(t.priority)}</td>
                <td>{label(t.status)}</td>
                {user?.role === 'SUPPORT' && <td>{t.assignee?.name ?? 'Unassigned'}</td>}
                {user?.role === 'SUPPORT' && <td>{t.createdBy?.name}</td>}
                <td>{formatDate(t.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}