import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import type { Ticket, TicketListResponse } from '../api';
import { useAuth } from '../auth/AuthContext';
import { formatDate, label, ticketCode } from '../format';
import { SlaFlagPill } from '../components/SlaBadge';
import { worstFlag } from '../sla';

const STATUSES = ['', 'OPEN', 'IN_PROGRESS', 'PENDING', 'RESOLVED', 'CLOSED'] as const;
const PRIORITIES = ['', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

export default function TicketListPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const status = searchParams.get('status') ?? '';
  const priority = searchParams.get('priority') ?? '';
  const assigneeId = searchParams.get('assigneeId') ?? '';
  const qParam = searchParams.get('q') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [qInput, setQInput] = useState(qParam);
  const [data, setData] = useState<TicketListResponse>({ items: [], total: 0, page: 1, pageSize: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Keep the search box in sync when URL changes (back/forward/clear).
  useEffect(() => {
    setQInput(qParam);
  }, [qParam]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (priority) params.set('priority', priority);
    if (assigneeId) params.set('assigneeId', assigneeId);
    if (qParam) params.set('q', qParam);
    params.set('page', String(page));
    params.set('pageSize', '10');

    setLoading(true);
    setError('');
    api<TicketListResponse>(`/tickets?${params.toString()}`)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [status, priority, assigneeId, qParam, page]);

  function updateFilters(next: Record<string, string>) {
    const nextParams = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(next)) {
      if (value) nextParams.set(key, value);
      else nextParams.delete(key);
    }
    // Any filter change resets to page 1.
    if (!('page' in next)) nextParams.set('page', '1');
    setSearchParams(nextParams);
  }

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    updateFilters({ q: qInput.trim() });
  }

  function clearFilters() {
    setQInput('');
    setSearchParams({});
  }

  const tickets: Ticket[] = data.items;
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <>
      <div className="row">
        <h2>{user?.role === 'CLIENT' ? 'My tickets' : 'All tickets'}</h2>
        <Link to="/tickets/new" className="button">New ticket</Link>
      </div>

      <form className="filters" onSubmit={submitSearch} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}>
        <label>
          Status{' '}
          <select value={status} onChange={(e) => updateFilters({ status: e.target.value })}>
            <option value="">All</option>
            {STATUSES.filter(Boolean).map((s) => (
              <option key={s} value={s}>{label(s)}</option>
            ))}
          </select>
        </label>

        <label>
          Priority{' '}
          <select value={priority} onChange={(e) => updateFilters({ priority: e.target.value })}>
            <option value="">All</option>
            {PRIORITIES.filter(Boolean).map((p) => (
              <option key={p} value={p}>{label(p)}</option>
            ))}
          </select>
        </label>

        {user?.role === 'SUPPORT' && (
          <label>
            Assignee{' '}
            <select value={assigneeId} onChange={(e) => updateFilters({ assigneeId: e.target.value })}>
              <option value="">All</option>
              <option value="me">Me</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </label>
        )}

        <label>
          Search{' '}
          <input
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Subject or description"
          />
        </label>
        <button type="submit">Search</button>
        <button type="button" className="secondary" onClick={clearFilters}>Clear</button>
      </form>

      {loading && <p>Loading...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !error && tickets.length === 0 && <p>No tickets found.</p>}

      {tickets.length > 0 && (
        <>
          <table>
            <thead>
              <tr>
                <th>ID</th><th>Subject</th><th>Priority</th><th>Status</th>
                {user?.role === 'SUPPORT' && <th>Assigned to</th>}
                {user?.role === 'SUPPORT' && <th>SLA</th>}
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
                  {user?.role === 'SUPPORT' && (
                    <td>{t.sla ? <SlaFlagPill flag={worstFlag(t.sla)} /> : <span className="muted">No SLA</span>}</td>
                  )}
                  {user?.role === 'SUPPORT' && <td>{t.createdBy?.name}</td>}
                  <td>{formatDate(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12 }}>
            <button
              type="button"
              className="secondary"
              onClick={() => updateFilters({ page: String(page - 1) })}
              disabled={page <= 1}
            >
              Previous
            </button>
            <span>Page {page} of {totalPages} ({data.total} total)</span>
            <button
              type="button"
              className="secondary"
              onClick={() => updateFilters({ page: String(page + 1) })}
              disabled={page >= totalPages}
            >
              Next
            </button>
          </div>
        </>
      )}
    </>
  );
}
