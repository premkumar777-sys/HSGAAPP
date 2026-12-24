import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="card">
      <div className="state">
        <h3>Page not found</h3>
        <p>
          <Link to="/">Back to the dashboard</Link>
        </p>
      </div>
    </div>
  );
}
