import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { STATUS_COLORS } from '../utils/format';
import { mediaUrl } from '../utils/api';

const PALETTE = [
  ['#e0ecff', '#0b3d91'], ['#fff4cc', '#8a6100'], ['#ffe3e3', '#b0161f'], ['#dcf7e9', '#13744a'],
  ['#efe5ff', '#5a2ca0'], ['#ffe9d6', '#a14d00'], ['#dff4fb', '#0d6783'], ['#f3f3f3', '#444'],
];
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function ProductImage({ product, className = '', size = 'md', tint }) {
  const src = mediaUrl(product && product.images && product.images[0]);
  let [bg, fg] = PALETTE[hash(product ? product.name : '') % PALETTE.length];
  // Colour placeholder for a colour option without its own photo
  if (tint) {
    bg = `linear-gradient(135deg, ${tint}22, ${tint}66)`;
    fg = tint;
  }
  const icon = (product && product.category && product.category.icon) || '🛍️';
  if (src) {
    return (
      <div className={`pimg ${className}`}>
        <img
          src={src}
          alt={product.name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.parentElement.classList.add('pimg-fallback');
          }}
        />
        <span className="pimg-icon" aria-hidden="true">{icon}</span>
      </div>
    );
  }
  return (
    <div className={`pimg pimg-fallback pimg-${size} ${className}`} style={{ background: bg, color: fg }} aria-label={product && product.name}>
      <span className="pimg-icon" aria-hidden="true">{icon}</span>
      {size !== 'sm' && <span className="pimg-brand">{product && product.brand}</span>}
    </div>
  );
}

export function Stars({ value = 0, count }) {
  if (!count) return null;
  return (
    <span className="stars">
      <span className={`rating-pill ${value >= 3 ? '' : 'low'}`}>{Number(value).toFixed(1)} ★</span>
      {count !== undefined && <span className="muted small">({count})</span>}
    </span>
  );
}

export function Badge({ children, color }) {
  return <span className={`badge badge-${color || STATUS_COLORS[children] || 'gray'}`}>{children}</span>;
}

export function Loader({ text = 'Loading…' }) {
  return (
    <div className="loader">
      <span className="spinner" /> {text}
    </div>
  );
}

export function Empty({ icon = '🛒', title, children }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  const nums = [];
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i += 1) nums.push(i);
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>‹ Prev</button>
      {nums.map((n) => (
        <button type="button" key={n} className={n === page ? 'active' : ''} onClick={() => onChange(n)}>
          {n}
        </button>
      ))}
      <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next ›</button>
    </nav>
  );
}

export function RequireAuth({ children }) {
  const { user, authReady } = useApp();
  const loc = useLocation();
  if (!authReady) return <Loader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}

export function RequireRole({ role, children }) {
  const { user, authReady } = useApp();
  const loc = useLocation();
  if (!authReady) return <Loader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  const ok = role === 'superadmin' ? user.role === 'superadmin' : ['admin', 'superadmin'].includes(user.role);
  if (!ok) {
    return (
      <div className="container">
        <Empty icon="🔒" title="Access denied">
          <p className="muted">You do not have permission to view this page.</p>
        </Empty>
      </div>
    );
  }
  return children;
}

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
