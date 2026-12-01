import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { api, qs } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { rm, fmtDate, ORDER_FLOW } from '../../utils/format';
import { Badge, Loader, Modal, Pagination, ProductImage, Empty } from '../../components/ui';
import ProductForm from '../../components/ProductForm';
import { ShopFields, shopBody } from './SellerAuth';
import { Timeline } from '../OrderDetail';

const VendorCtx = createContext(null);
const useVendor = () => useContext(VendorCtx);

const LINKS = [
  ['/seller', '📊', 'Dashboard', true],
  ['/seller/products', '🏷️', 'My Products'],
  ['/seller/orders', '📦', 'My Orders'],
  ['/seller/shop', '🏪', 'Shop Profile'],
];

function StatusScreen({ vendor }) {
  const info = {
    pending: ['⏳', 'Application under review', 'Thanks for applying! Our team is verifying your shop details. You will get access to your seller dashboard as soon as you are approved — usually within 1–2 working days.'],
    rejected: ['❌', 'Application not approved', 'Unfortunately your application was not approved.'],
    suspended: ['⛔', 'Seller account suspended', 'Your shop is temporarily suspended and your products are hidden from the store. Please contact support.'],
  }[vendor.status];
  return (
    <div className="container narrow">
      <div className="panel status-screen">
        <div className="status-icon">{info[0]}</div>
        <h1 className="h2">{info[1]}</h1>
        <p className="muted">{info[2]}</p>
        <div className="status-card">
          <div><span className="muted small">Shop</span><b>{vendor.shopName}</b></div>
          <div><span className="muted small">Submitted</span><b>{fmtDate(vendor.createdAt, true)}</b></div>
          <div><span className="muted small">Status</span><Badge color={{ pending: 'amber', rejected: 'red', suspended: 'gray' }[vendor.status]}>{vendor.status}</Badge></div>
        </div>
        {vendor.rejectionReason && <p className="note">Reason: {vendor.rejectionReason}</p>}
        {vendor.status === 'rejected' && <Link to="/seller/register" className="btn btn-primary">Update details &amp; re-apply</Link>}
        <p><Link to="/">← Continue shopping</Link></p>
      </div>
    </div>
  );
}

export function SellerLayout() {
  const { user, authReady, setUser, logout } = useApp();
  const navigate = useNavigate();
  const [vendor, setVendor] = useState(undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    api('/vendors/me').then(setVendor).catch(() => setVendor(null));
    // Role may have changed to "vendor" since login (after approval)
    api('/auth/me').then(setUser).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user && user._id]);

  if (!authReady) return <Loader />;
  if (!user) return <Navigate to="/seller/login" replace />;
  if (vendor === undefined) return <Loader />;
  if (vendor === null) return <Navigate to="/seller/register" replace />;
  if (vendor.status !== 'approved') return <StatusScreen vendor={vendor} />;

  return (
    <VendorCtx.Provider value={{ vendor, setVendor }}>
      <div className="admin seller">
        <aside className={`admin-side ${open ? 'open' : ''}`}>
          <Link to="/seller" className="admin-brand">🛒 Malaysia<b>Kart</b></Link>
          <div className="role-chip seller-chip">SELLER HUB</div>
          <div className="shop-chip">{vendor.shopName}</div>
          <nav>
            {LINKS.map(([to, icon, label, end]) => (
              <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}><span aria-hidden="true">{icon}</span> {label}</NavLink>
            ))}
            <a href={`/shop/${vendor.slug}`} target="_blank" rel="noreferrer"><span aria-hidden="true">👁️</span> View my shop ↗</a>
          </nav>
          <div className="side-foot">
            <Link to="/">← Back to store</Link>
            <button type="button" onClick={() => { logout(); navigate('/seller/login'); }}>Logout</button>
          </div>
        </aside>
        <div className="admin-main">
          <header className="admin-top">
            <button type="button" className="icon-btn show-sm" onClick={() => setOpen((o) => !o)} aria-label="Menu">☰</button>
            <span className="muted">Signed in as <b>{user.name}</b> · {vendor.shopName}</span>
          </header>
          <div className="admin-content"><Outlet /></div>
        </div>
        {open && <div className="side-backdrop" onClick={() => setOpen(false)} />}
      </div>
    </VendorCtx.Provider>
  );
}

export function SellerDashboard() {
  const { vendor } = useVendor();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/vendor/stats').then(setS).catch((e) => setError(e.message));
  }, []);
  if (error) return <p className="error">{error}</p>;
  if (!s) return <Loader />;
  const cards = [
    ['Total sales', rm(s.revenue), '💰', 'excl. cancelled'],
    ['Orders', s.orders, '📦', `${s.pendingOrders} to process`],
    ['Units sold', s.unitsSold, '📈', 'all time'],
    ['Products', s.products, '🏷️', `${s.activeProducts} live · ${s.lowStock.length} low stock`],
  ];
  return (
    <div>
      <div className="page-head">
        <h1 className="h2">Welcome, {vendor.shopName} 👋</h1>
        <Link to="/seller/products?new=1" className="btn btn-primary">+ Add product</Link>
      </div>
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
          <div className="panel-head"><h3>Recent orders</h3><Link to="/seller/orders" className="small">View all</Link></div>
          <table className="table">
            <thead><tr><th>Order</th><th>Your items</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {s.recentOrders.map((o) => (
                <tr key={o._id}>
                  <td>#{o.orderNumber}<div className="muted small">{fmtDate(o.createdAt, true)}</div></td>
                  <td>{o.items.map((i) => `${i.qty}× ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(', ')}</td>
                  <td>{rm(o.myTotal)}</td>
                  <td><Badge>{o.status}</Badge></td>
                </tr>
              ))}
              {!s.recentOrders.length && <tr><td colSpan={4} className="muted">No orders yet — add products to start selling!</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h3>⚠ Low stock</h3>
          {s.lowStock.map((p) => <div key={p._id} className="sum-row"><span>{p.name}</span><span className={p.stock === 0 ? 'red' : 'amber'}><b>{p.stock}</b> left</span></div>)}
          {!s.lowStock.length && <p className="muted">All your products are well stocked.</p>}
        </section>
      </div>
    </div>
  );
}

export function SellerProducts() {
  const { toast } = useApp();
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(() => (new URLSearchParams(window.location.search).get('new') ? 'new' : null));

  const load = useCallback(() => {
    api(`/vendor/products${qs({ q, page })}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [q, page, toast]);
  useEffect(() => {
    api('/categories').then(setCategories).catch(() => {});
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const openEdit = async (p) => {
    try {
      setEditing(await api(`/vendor/products/${p._id}`));
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  const remove = async (p) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Delete "${p.name}"? Its photos will be removed too.`)) return;
    try {
      await api(`/vendor/products/${p._id}`, { method: 'DELETE' });
      toast('Product deleted');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-head">
        <h1 className="h2">My Products {data && <span className="muted small">({data.total})</span>}</h1>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')} disabled={!categories.length}>+ Add product</button>
      </div>
      <div className="toolbar"><input placeholder="Search my products…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search my products" /></div>
      {!data ? <Loader /> : data.total === 0 && !q ? (
        <div className="card"><Empty icon="📦" title="No products yet"><p className="muted">Add your first product with photos to start selling.</p><button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>+ Add product</button></Empty></div>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th /><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Sold</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.products.map((p) => (
                <tr key={p._id}>
                  <td className="thumb-cell"><ProductImage product={p} size="sm" /></td>
                  <td><b>{p.name}</b><div className="muted small">{p.brand} · {p.images.length} photo{p.images.length === 1 ? '' : 's'}</div></td>
                  <td>{p.category ? p.category.name : '—'}</td>
                  <td>{rm(p.price)}</td>
                  <td className={p.stock === 0 ? 'red' : p.stock <= 5 ? 'amber' : ''}><b>{p.stock}</b></td>
                  <td>{p.sold}</td>
                  <td>{p.isActive ? <Badge color="green">Live</Badge> : <Badge color="gray">Hidden</Badge>}</td>
                  <td className="nowrap">
                    <a className="btn btn-sm" href={`/product/${p.slug}`} target="_blank" rel="noreferrer">View</a>{' '}
                    <button type="button" className="btn btn-sm" onClick={() => openEdit(p)}>Edit</button>{' '}
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(p)}>Delete</button>
                  </td>
                </tr>
              ))}
              {!data.products.length && <tr><td colSpan={8} className="muted center">No matching products</td></tr>}
            </tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </div>
      )}
      {editing && categories.length > 0 && (
        <ProductForm
          initial={editing === 'new' ? null : editing}
          categories={categories}
          base="/vendor/products"
          adminFields={false}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

function SellerOrderModal({ order, onClose, onChanged }) {
  const { toast } = useApp();
  const [o, setO] = useState(order);
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const final = ['Delivered', 'Cancelled'].includes(o.status);
  const next = [...ORDER_FLOW.filter((s) => ORDER_FLOW.indexOf(s) > ORDER_FLOW.indexOf(o.status)), 'Cancelled'];
  const a = o.shippingAddress;

  const update = async (e) => {
    e.preventDefault();
    try {
      const res = await api(`/vendor/orders/${o._id}/status`, { method: 'PUT', body: { status, note } });
      setO(res);
      setStatus('');
      setNote('');
      toast(`Order marked ${res.status}`);
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <Modal title={`Order #${o.orderNumber}`} onClose={onClose} wide>
      <div className="row gap wrap"><Badge>{o.status}</Badge><Badge>{o.paymentStatus}</Badge><span className="muted small">{fmtDate(o.createdAt, true)} · {o.paymentMethod}</span></div>
      <Timeline order={o} />
      <h4>Ship to</h4>
      <p>{a.fullName} · {a.phone}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.postcode}</p>
      <table className="table">
        <thead><tr><th>Your item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
        <tbody>{o.items.map((i) => <tr key={i._id}><td>{i.name}{i.variantName && <div className="muted small">Colour: {i.variantName}</div>}</td><td>{i.qty}</td><td>{rm(i.price)}</td><td>{rm(i.price * i.qty)}</td></tr>)}</tbody>
      </table>
      <div className="sum-row total"><span>Your earnings (before fees)</span><span>{rm(o.myTotal)}</span></div>
      {final ? <p className="muted">This order is {o.status}.</p> : o.canManage ? (
        <form className="status-form" onSubmit={update}>
          <select required value={status} onChange={(e) => setStatus(e.target.value)} aria-label="New status">
            <option value="">Update status…</option>
            {next.map((s) => <option key={s}>{s}</option>)}
          </select>
          <input placeholder="Note (courier & tracking no.)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className={`btn ${status === 'Cancelled' ? 'btn-danger' : 'btn-primary'}`}>Update</button>
        </form>
      ) : (
        <p className="note small">This order also contains items from other sellers, so Malaysia Kart manages its delivery status. Please pack and hand over your items.</p>
      )}
    </Modal>
  );
}

export function SellerOrders() {
  const { toast } = useApp();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(() => {
    api(`/vendor/orders${qs({ status, page })}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [status, page, toast]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="page-head"><h1 className="h2">My Orders {data && <span className="muted small">({data.total})</span>}</h1></div>
      <div className="tabs">
        {['', ...ORDER_FLOW, 'Cancelled'].map((s) => (
          <button type="button" key={s || 'all'} className={status === s ? 'active' : ''} onClick={() => { setStatus(s); setPage(1); }}>{s || 'All'}</button>
        ))}
      </div>
      {!data ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Your items</th><th>Amount</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o._id}>
                  <td><b>#{o.orderNumber}</b><div className="muted small">{fmtDate(o.createdAt, true)}</div></td>
                  <td>{o.customerName}<div className="muted small">{o.shippingAddress.city}, {o.shippingAddress.state}</div></td>
                  <td>{o.items.map((i) => `${i.qty}× ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(', ')}{!o.canManage && <div className="muted small">+ items from other sellers</div>}</td>
                  <td>{rm(o.myTotal)}</td>
                  <td><Badge>{o.status}</Badge></td>
                  <td><button type="button" className="btn btn-sm" onClick={() => setOpen(o)}>{o.canManage && !['Delivered', 'Cancelled'].includes(o.status) ? 'Manage' : 'View'}</button></td>
                </tr>
              ))}
              {!data.orders.length && <tr><td colSpan={6} className="muted center">No orders</td></tr>}
            </tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </div>
      )}
      {open && <SellerOrderModal order={open} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
}

export function SellerShop() {
  const { vendor, setVendor } = useVendor();
  const { settings, toast } = useApp();
  const a = vendor.address || {};
  const [f, setF] = useState({
    shopName: vendor.shopName, phone: vendor.phone, businessRegNo: vendor.businessRegNo || '', description: vendor.description || '',
    line1: a.line1 || '', city: a.city || '', state: a.state || '', postcode: a.postcode || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    try {
      setVendor(await api('/vendor/profile', { method: 'PUT', body: shopBody(f) }));
      toast('Shop profile saved');
    } catch (err) {
      toast(err.message, 'error');
    }
  };
  return (
    <div>
      <h1 className="h2">Shop Profile</h1>
      <form className="card form grid2" onSubmit={save}>
        <ShopFields f={f} set={set} states={(settings && settings.states) || []} />
        <p className="span2 muted small">Your public shop page: <a href={`/shop/${vendor.slug}`} target="_blank" rel="noreferrer">/shop/{vendor.slug}</a></p>
        <div className="span2"><button className="btn btn-primary">Save profile</button></div>
      </form>
    </div>
  );
}
