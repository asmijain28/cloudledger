import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** The shell around every logged-in page: top navigation + page content. */
export default function Layout() {
  const { user, logout } = useAuth();
  const linkClass = ({ isActive }) => `nav__link ${isActive ? 'nav__link--active' : ''}`;

  return (
    <div className="app">
      <header className="nav">
        <span className="brand">☁ CloudLedger</span>
        <nav className="nav__links">
          <NavLink to="/" end className={linkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/projects" className={linkClass}>
            Projects
          </NavLink>
          <NavLink to="/resources" className={linkClass}>
            Resources
          </NavLink>
        </nav>
        <div className="nav__user">
          <span className="muted">{user?.name}</span>
          <button className="btn btn--ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
