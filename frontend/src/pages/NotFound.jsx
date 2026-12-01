import { Link } from 'react-router-dom';
import { Empty } from '../components/ui';

export default function NotFound() {
  return (
    <div className="container">
      <div className="panel">
        <Empty icon="🧭" title="Page not found">
          <p className="muted">The page you are looking for does not exist.</p>
          <Link to="/" className="btn btn-primary">Go to home</Link>
        </Empty>
      </div>
    </div>
  );
}
