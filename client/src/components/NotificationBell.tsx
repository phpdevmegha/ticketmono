import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type Notification,
} from '../api';

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Request failed';
}

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function labelFor(type: string) {
  return type.replace(/_/g, ' ');
}

export default function NotificationBell() {
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const refreshCount = useCallback(async () => {
    try {
      setCount(await getUnreadNotificationCount());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    // Initial fetch is an external-system sync; state updates happen after await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshCount();

    const timer = window.setInterval(() => {
      void refreshCount();
    }, 30_000);
    const onFocus = () => {
      void refreshCount();
    };

    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshCount]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      setItems(await listNotifications());
      await refreshCount();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [refreshCount]);

  useEffect(() => {
    if (!open) return;

    // Loading the dropdown is an external-system sync; state updates happen after await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadItems();

    const onPointerDown = (event: PointerEvent) => {
      if (
        panelRef.current
        && event.target instanceof Node
        && !panelRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, loadItems]);

  async function markRead(id: number) {
    try {
      const updated = await markNotificationRead(id);
      setItems((current) => current.map((item) => (item.id === id ? updated : item)));
      await refreshCount();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function markAllRead() {
    try {
      await markAllNotificationsRead();
      const now = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, readAt: now })));
      setCount(0);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function openNotification(notification: Notification) {
    if (!notification.readAt) await markRead(notification.id);
    setOpen(false);
    navigate(`/tickets/${notification.ticketId}`);
  }

  return (
    <div className="notifications" ref={panelRef}>
      <button
        type="button"
        className="bell-button"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">🔔</span>
        {count > 0 && (
          <span className="bell-count">{count > 99 ? '99+' : count}</span>
        )}
      </button>

      {open && (
        <div className="notification-panel" role="dialog" aria-label="Notifications">
          <div className="notification-head">
            <strong>Notifications</strong>
            <button
              type="button"
              className="link"
              onClick={() => void markAllRead()}
              disabled={count === 0}
            >
              Mark all read
            </button>
          </div>

          {error && <div className="notification-error">{error}</div>}

          {loading ? (
            <div className="notification-empty">Loading…</div>
          ) : items.length === 0 ? (
            <div className="notification-empty">No notifications yet.</div>
          ) : (
            <ul className="notification-list">
              {items.map((notification) => (
                <li
                  key={notification.id}
                  className={`notification-item${notification.readAt ? '' : ' unread'}`}
                >
                  <button
                    type="button"
                    className="notification-open"
                    onClick={() => void openNotification(notification)}
                  >
                    <span className="notification-message">{notification.message}</span>
                    <span className="notification-meta">
                      {labelFor(notification.type)} · {formatWhen(notification.createdAt)}
                    </span>
                  </button>
                  {!notification.readAt && (
                    <button
                      type="button"
                      className="link notification-read"
                      onClick={() => void markRead(notification.id)}
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
