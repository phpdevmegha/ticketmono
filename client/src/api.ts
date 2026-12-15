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
  sla?: SlaInfo | null;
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

export type Attachment = {
  id: number;
  ticketId: number;
  messageId: number | null;
  uploadedById?: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  uploadedBy?: { id: string; name: string };
};

export type SlaFlag = 'ON_TRACK' | 'AT_RISK' | 'BREACHED' | 'MET';
export type TimerInfo = { flag: SlaFlag; dueAt: string; completedAt: string | null };
export type SlaInfo = { response: TimerInfo; resolution: TimerInfo };

export type Notification = {
  id: number;
  userId: string;
  ticketId: number;
  type: string;
  message: string;
  dedupeKey: string | null;
  readAt: string | null;
  createdAt: string;
};

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const isForm = options.body instanceof FormData;
  const headers = new Headers(options.headers ?? {});
  if (!isForm && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API}${path}`, { ...options, headers });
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

export function listNotifications() {
  return api<Notification[]>('/notifications');
}

export async function getUnreadNotificationCount() {
  const result = await api<{ count: number }>('/notifications/unread-count');
  return result.count;
}

export function markNotificationRead(id: number) {
  return api<Notification>(`/notifications/${id}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead() {
  return api<{ updated: boolean }>('/notifications/read-all', { method: 'PATCH' });
}

export async function uploadFile<T>(path: string, file: File, messageId?: number): Promise<T> {
  const token = localStorage.getItem('token');
  const form = new FormData();
  form.append('file', file);
  if (messageId !== undefined) form.append('messageId', String(messageId));
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    throw new Error(message ?? 'Upload failed');
  }
  return data as T;
}

export async function deleteAttachment(path: string): Promise<void> {
  await api(path, { method: 'DELETE' });
}

export async function downloadAttachment(ticketId: number, a: Attachment) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API}/tickets/${ticketId}/attachments/${a.id}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    throw new Error(message ?? 'Download failed');
  }
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = a.originalName;
  link.click();
  URL.revokeObjectURL(url);
}
