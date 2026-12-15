import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-image" src="/logo.jpg" alt="Maraplus" />
          <div>
            <div className="brand-title">Sorteos</div>
            <div className="brand-sub">Panel de control</div>
          </div>
        </div>

        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
            Sorteos
          </NavLink>
          <NavLink to="/tickets" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
            Tickets
          </NavLink>
          {isAdmin && (
            <NavLink to="/draw" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              Realizar sorteo
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/users" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              Usuarios
            </NavLink>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-box">
            <div className="user-name">{user?.name}</div>
            <div className="user-meta">{user?.email}</div>
            {user?.location && <div className="user-meta">Ubicación: {user.location}</div>}
            <span className={`role-badge role-${user?.role}`}>
              {user?.role === 'manager' ? 'Gerente' : 'Administrador'}
            </span>
          </div>
          <button className="btn btn-ghost btn-block" onClick={handleLogout}>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
