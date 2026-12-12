import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="auth-page">
      <div className="card auth-card center">
        <h1>404</h1>
        <p className="muted">This page does not exist.</p>
        <Link to="/">Go to dashboard</Link>
      </div>
    </div>
  );
}
