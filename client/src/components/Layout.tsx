import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import NotificationBell from './NotificationBell';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <header className="bar">
        <Link to="/tickets" className="brand">TicketMono</Link>
        <div className="bar-actions">
          <NotificationBell />
          <span>
            {user?.name} ({user?.role}){' '}
            <button onClick={() => { logout(); navigate('/login'); }}>Log out</button>
          </span>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}