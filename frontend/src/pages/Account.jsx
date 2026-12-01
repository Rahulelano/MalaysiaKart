import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { useApp } from '../context/AppContext';
import { rm, fmtDate } from '../utils/format';
import { Badge, Empty, Loader, ProductImage } from '../components/ui';

const GROUPS = [
  ['My Stuff', [
    ['/account', '🏠', 'Dashboard', true],
    ['/account/orders', '📦', 'My Orders'],
    ['/account/wishlist', '♡', 'My Wishlist'],
    ['/account/reviews', '⭐', 'My Reviews & Ratings'],
    ['/account/notifications', '🔔', 'Notifications'],
    ['/account/coupons', '🎟️', 'My Coupons'],
  ]],
  ['Account Settings', [
    ['/account/profile', '👤', 'Profile Information'],
    ['/account/addresses', '📍', 'Manage Addresses'],
    ['/account/password', '🔒', 'Change Password'],
  ]],
];

export function AccountLayout() {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  return (
    <div className="container account">
      <aside className="account-nav">
        <div className="panel hello-card">
          <div className="avatar">{user.name.charAt(0).toUpperCase()}</div>
          <div><span className="muted small">Hello,</span><br /><b>{user.name}</b></div>
        </div>
        <nav className="panel account-links">
          {GROUPS.map(([title, links]) => (
            <div key={title} className="acc-group">
              <div className="acc-title">{title}</div>
              {links.map(([to, icon, label, end]) => (
                <NavLink key={to} to={to} end={end}><span aria-hidden="true">{icon}</span>{label}</NavLink>
              ))}
            </div>
          ))}
          <div className="acc-group">
            <div className="acc-title">Sell</div>
            {user.role === 'vendor'
              ? <NavLink to="/seller"><span aria-hidden="true">🏪</span>Seller Dashboard</NavLink>
              : <NavLink to="/seller/register"><span aria-hidden="true">🏪</span>Become a Seller</NavLink>}
          </div>
          <button type="button" className="acc-logout" onClick={() => { logout(); navigate('/'); }}>⏻ Logout</button>
        </nav>
      </aside>
      <section className="panel account-body">
        <Outlet />
      </section>
    </div>
  );
}

export function AccountOverview() {
  const { user } = useApp();
  const [d, setD] = useState(null);
  useEffect(() => {
    api('/users/dashboard').then(setD).catch(() => setD(false));
  }, []);
  if (d === null) return <Loader />;
  if (d === false) return <p className="error">Could not load your dashboard.</p>;
  const tiles = [
    ['/account/orders', '📦', d.orders.total, 'Total orders'],
    ['/account/orders', '🚚', d.orders.active, 'In progress'],
    ['/account/orders', '✅', d.orders.delivered, 'Delivered'],
    ['/account/wishlist', '♡', d.wishlistCount, 'Wishlist'],
    ['/account/reviews', '⭐', d.reviewCount, 'Reviews'],
    ['/account/addresses', '📍', d.addressCount, 'Addresses'],
  ];
  return (
    <div>
      <h2>Selamat datang, {user.name.split(' ')[0]}! 👋</h2>
      <p className="muted">Member since {fmtDate(user.createdAt)}</p>
      <div className="acc-tiles">
        {tiles.map(([to, icon, value, label]) => (
          <Link key={label} to={to} className="acc-tile"><span className="acc-ico">{icon}</span><b>{value}</b><span className="muted small">{label}</span></Link>
        ))}
      </div>
      <div className="acc-money">
        <div><span className="muted small">Total spent</span><b>{rm(d.totalSpent)}</b></div>
        <div><span className="muted small">Saved with coupons</span><b className="green">{rm(d.totalSaved)}</b></div>
      </div>
      {d.vendor && (
        <div className="note">🏪 Your shop <b>{d.vendor.shopName}</b> is <b>{d.vendor.status}</b>. <Link to="/seller">Go to Seller Hub →</Link></div>
      )}
      {!d.vendor && user.role === 'customer' && (
        <Link to="/seller/register" className="sell-banner">
          <div><b>Have something to sell?</b><br /><span>Open your own shop on Malaysia Kart and reach buyers nationwide.</span></div>
          <span className="btn btn-light">Become a seller →</span>
        </Link>
      )}
      <div className="panel-head mt"><h3>Recent orders</h3><Link to="/account/orders" className="small">View all</Link></div>
      {d.recentOrders.length === 0 ? <p className="muted">No orders yet. <Link to="/products">Start shopping</Link></p> : d.recentOrders.map((o) => (
        <Link key={o._id} to={`/orders/${o._id}`} className="mini-order">
          <div className="grow"><b>#{o.orderNumber}</b><div className="muted small">{o.items.map((i) => i.name).join(', ')}</div></div>
          <div className="right"><Badge>{o.status}</Badge><div className="small">{rm(o.total)}</div></div>
        </Link>
      ))}
    </div>
  );
}

export function MyReviews() {
  const [d, setD] = useState(null);
  useEffect(() => {
    api('/users/reviews').then(setD).catch(() => setD({ reviews: [], pending: [] }));
  }, []);
  if (!d) return <Loader />;
  return (
    <div>
      <h2>My Reviews &amp; Ratings</h2>
      {d.pending.length > 0 && (
        <div className="note">
          <b>Rate your recent purchases:</b>
          <div className="offer-chips mt-sm">{d.pending.map((p) => <Link key={p.productId} to={`/product/${p.slug}`} className="chip">★ {p.name}</Link>)}</div>
        </div>
      )}
      {d.reviews.length === 0 ? <Empty icon="⭐" title="No reviews yet"><p className="muted">You can review products after they are delivered.</p></Empty> : d.reviews.map((r) => (
        <div key={r._id} className="my-review">
          <Link to={`/product/${r.product.slug}`} className="mini-thumb"><ProductImage product={r.product} size="sm" /></Link>
          <div className="grow">
            <Link to={`/product/${r.product.slug}`}>{r.product.name}</Link>
            <div className="row gap-sm"><span className={`rating-pill ${r.rating >= 3 ? '' : 'low'}`}>{r.rating} ★</span><span className="muted small">{fmtDate(r.createdAt)}</span></div>
            {r.comment && <p>{r.comment}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Notifications() {
  const [list, setList] = useState(null);
  useEffect(() => {
    api('/users/notifications').then(setList).catch(() => setList([]));
  }, []);
  if (!list) return <Loader />;
  const icon = { Pending: '🧾', Confirmed: '👍', Packed: '📦', Shipped: '🚚', 'Out for Delivery': '🛵', Delivered: '✅', Cancelled: '❌' };
  return (
    <div>
      <h2>Notifications</h2>
      {list.length === 0 ? <Empty icon="🔔" title="No notifications yet" /> : list.map((n) => (
        <Link key={n._id} to={`/orders/${n.orderId}`} className="notif">
          <span className="notif-ico">{icon[n.status] || '🔔'}</span>
          <div className="grow">
            <b>{n.status === 'Pending' ? 'Order placed' : `Order ${n.status.toLowerCase()}`}</b> — #{n.orderNumber}
            <div className="small">{n.firstItem}{n.more > 0 ? ` +${n.more} more` : ''}{n.note && n.status !== 'Pending' ? ` · ${n.note}` : ''}</div>
          </div>
          <span className="muted small nowrap">{fmtDate(n.at, true)}</span>
        </Link>
      ))}
    </div>
  );
}

export function MyCoupons() {
  const [list, setList] = useState(null);
  const { toast } = useApp();
  useEffect(() => {
    api('/coupons/available').then(setList).catch(() => setList([]));
  }, []);
  if (!list) return <Loader />;
  return (
    <div>
      <h2>My Coupons</h2>
      {list.length === 0 ? <Empty icon="🎟️" title="No coupons available right now" /> : (
        <div className="coupon-grid">
          {list.map((c) => (
            <div key={c.code} className="coupon-card">
              <div className="coupon-val">{c.type === 'percent' ? `${c.value}% OFF` : `${rm(c.value)} OFF`}</div>
              <div className="small">{c.description}</div>
              <div className="muted small">Min. order {rm(c.minOrder)}{c.maxDiscount ? ` · max ${rm(c.maxDiscount)}` : ''}</div>
              <button type="button" className="coupon-code" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(c.code); toast(`Copied ${c.code}`); }}>{c.code} ⧉</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
