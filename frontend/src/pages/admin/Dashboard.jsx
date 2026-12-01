import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../utils/api';
import { rm, fmtDate } from '../../utils/format';
import { Badge, Loader } from '../../components/ui';

function SalesChart({ data }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  return (
    <div className="bars" role="img" aria-label="Revenue for the last 7 days">
      {data.map((d) => (
        <div key={d.date} className="bar-col" title={`${d.date}: ${rm(d.revenue)} (${d.orders} orders)`}>
          <span className="bar-val">{d.revenue ? `RM${Math.round(d.revenue)}` : ''}</span>
          <div className="bar" style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%` }} />
          <span className="bar-label">{new Date(d.date).toLocaleDateString('en-MY', { weekday: 'short' })}</span>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/admin/stats').then(setS).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!s) return <Loader />;

  const cards = [
    ['Total revenue', rm(s.revenue), '💰', 'excl. cancelled'],
    ['Orders', s.totalOrders, '📦', `${s.pendingOrders} pending`],
    ['Customers', s.customers, '👥', 'registered'],
    ['Products', s.products, '🏷️', `${s.lowStock.length} low on stock`],
  ];

  return (
    <div>
      <h1 className="h2">Dashboard</h1>
      {s.pendingVendors > 0 && (
        <Link to="/admin/vendors" className="note alert-link">🏪 <b>{s.pendingVendors}</b> seller application{s.pendingVendors > 1 ? 's' : ''} waiting for verification → Review now</Link>
      )}
      <div className="stat-grid">
        {cards.map(([label, value, icon, sub]) => (
          <div key={label} className="stat">
            <div className="stat-icon">{icon}</div>
            <div><div className="muted small">{label}</div><div className="stat-value">{value}</div><div className="muted small">{sub}</div></div>
          </div>
        ))}
      </div>
      <div className="dash-grid">
        <section className="card">
          <h3>Revenue — last 7 days</h3>
          <SalesChart data={s.last7} />
        </section>
        <section className="card">
          <h3>Orders by status</h3>
          {Object.keys(s.ordersByStatus).length === 0 && <p className="muted">No orders yet.</p>}
          {Object.entries(s.ordersByStatus).map(([k, v]) => (
            <div key={k} className="sum-row"><Badge>{k}</Badge><b>{v}</b></div>
          ))}
        </section>
      </div>
      <div className="dash-grid">
        <section className="card">
          <div className="panel-head"><h3>Recent orders</h3><Link to="/admin/orders" className="small">View all</Link></div>
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              {s.recentOrders.map((o) => (
                <tr key={o._id}>
                  <td>#{o.orderNumber}<div className="muted small">{fmtDate(o.createdAt, true)}</div></td>
                  <td>{o.user ? o.user.name : '—'}</td>
                  <td>{rm(o.total)}</td>
                  <td><Badge>{o.status}</Badge></td>
                </tr>
              ))}
              {!s.recentOrders.length && <tr><td colSpan={4} className="muted">No orders yet</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h3>⚠ Low stock</h3>
          {s.lowStock.map((p) => (
            <div key={p._id} className="sum-row"><span>{p.name}</span><span className={p.stock === 0 ? 'red' : 'amber'}><b>{p.stock}</b> left</span></div>
          ))}
          {!s.lowStock.length && <p className="muted">All products well stocked.</p>}
          <h3 className="mt">🔥 Top sellers</h3>
          {s.topProducts.map((p) => (
            <div key={p._id} className="sum-row"><span>{p.name}</span><b>{p.sold} sold</b></div>
          ))}
          {!s.topProducts.length && <p className="muted">No sales yet.</p>}
        </section>
      </div>
    </div>
  );
}
