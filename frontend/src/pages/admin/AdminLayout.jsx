import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';

const ADMIN_LINKS = [
  ['/admin', '📊', 'Dashboard', true],
  ['/admin/orders', '📦', 'Orders'],
  ['/admin/products', '🏷️', 'Products'],
  ['/admin/categories', '🗂️', 'Categories'],
  ['/admin/banners', '🖼️', 'Hero Banners'],
  ['/admin/vendors', '🏪', 'Sellers'],
  ['/admin/customers', '👥', 'Customers'],
  ['/admin/coupons', '🎟️', 'Coupons'],
];
const SUPER_LINKS = [
  ['/admin/staff', '🛡️', 'Admins & Staff'],
  ['/admin/users', '🧑‍🤝‍🧑', 'All Users & Roles'],
  ['/admin/settings', '⚙️', 'Store Settings'],
  ['/admin/activity', '📝', 'Activity Log'],
];

export default function AdminLayout() {
  const { user, isSuperAdmin, logout } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const link = ([to, icon, label, end]) => (
    <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}>
      <span aria-hidden="true">{icon}</span> {label}
    </NavLink>
  );

  return (
    <div className="admin">
      <aside className={`admin-side ${open ? 'open' : ''}`}>
        <Link to="/admin" className="admin-brand">🛒 Malaysia<b>Kart</b></Link>
        <div className="role-chip">{isSuperAdmin ? 'SUPER ADMIN' : 'ADMIN'}</div>
        <nav>
          {ADMIN_LINKS.map(link)}
          {isSuperAdmin && (
            <>
              <div className="side-label">Super admin</div>
              {SUPER_LINKS.map(link)}
            </>
          )}
        </nav>
        <div className="side-foot">
          <Link to="/">← Back to store</Link>
          <button type="button" onClick={() => { logout(); navigate('/login'); }}>Logout</button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <button type="button" className="icon-btn show-sm" onClick={() => setOpen((o) => !o)} aria-label="Menu">☰</button>
          <span className="muted">Signed in as <b>{user.name}</b> ({user.email})</span>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </div>
      {open && <div className="side-backdrop" onClick={() => setOpen(false)} />}
    </div>
  );
}
