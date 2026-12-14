const API = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export type Role = 'CLIENT' | 'SUPPORT';
export type User = { id: string; name: string; email: string; role: Role };
export type Ticket = {
  id: number;
  subject: string;
  description: string;
  priority: string;
  status: string;
  createdAt: string;
  createdById?: string;
  assigneeId?: string | null;
  createdBy?: { id: string; name: string; email?: string };
  assignee?: { id: string; name: string } | null;
  permissions?: {
    nextStatuses: string[];
    canAssign: boolean;
    canAddInternalNote: boolean;
  };
};

export type TicketListResponse = {
  items: Ticket[];
  total: number;
  page: number;
  pageSize: number;
};

export type Message = {
  id: number;
  body: string;
  isInternal: boolean;
  createdAt: string;
  author?: { id: string; name: string };
};

export type HistoryEntry = {
  id: number;
  action: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: string;
  actor?: { id: string; name: string };
};
export async function api<T>(path: string, options: Omit<RequestInit, 'headers'> = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    throw new Error(message ?? 'Request failed');
  }
  return data as T;
}