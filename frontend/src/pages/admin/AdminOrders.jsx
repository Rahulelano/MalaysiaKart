import { useCallback, useEffect, useState } from 'react';
import { api, qs } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { rm, fmtDate, ORDER_FLOW, PAYMENT_LABELS } from '../../utils/format';
import { Badge, Loader, Modal, Pagination } from '../../components/ui';
import { Timeline } from '../OrderDetail';

const STATUSES = [...ORDER_FLOW, 'Cancelled'];

function OrderModal({ id, onClose, onChanged }) {
  const { toast } = useApp();
  const [order, setOrder] = useState(null);
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    api(`/orders/${id}`).then(setOrder).catch((e) => toast(e.message, 'error'));
  }, [id, toast]);

  if (!order) return <Modal title="Order" onClose={onClose}><Loader /></Modal>;
  const final = ['Delivered', 'Cancelled'].includes(order.status);
  const nextOptions = STATUSES.filter((s) => s === 'Cancelled' || ORDER_FLOW.indexOf(s) > ORDER_FLOW.indexOf(order.status));
  const a = order.shippingAddress;

  const update = async (e) => {
    e.preventDefault();
    if (!status) return;
    try {
      const o = await api(`/admin/orders/${id}/status`, { method: 'PUT', body: { status, note } });
      setOrder({ ...o, user: order.user });
      setStatus('');
      setNote('');
      toast(`Order marked ${o.status}`);
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <Modal title={`Order #${order.orderNumber}`} onClose={onClose} wide>
      <div className="row gap wrap"><Badge>{order.status}</Badge><Badge>{order.paymentStatus}</Badge><span className="muted small">{fmtDate(order.createdAt, true)}</span></div>
      <Timeline order={order} />
      <div className="two-col">
        <div><h4>Customer</h4><p>{order.user.name}<br />{order.user.email}<br />{order.user.phone}</p></div>
        <div><h4>Ship to</h4><p>{a.fullName} · {a.phone}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.postcode}</p></div>
      </div>
      <table className="table">
        <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
        <tbody>
          {order.items.map((i) => <tr key={i._id}><td>{i.name}{i.variantName && <div className="muted small">Colour: {i.variantName}</div>}</td><td>{i.qty}</td><td>{rm(i.price)}</td><td>{rm(i.price * i.qty)}</td></tr>)}
        </tbody>
      </table>
      <div className="sum-row"><span>Items</span><span>{rm(order.itemsTotal)}</span></div>
      {order.discount > 0 && <div className="sum-row green"><span>Coupon {order.couponCode}</span><span>− {rm(order.discount)}</span></div>}
      <div className="sum-row"><span>Shipping</span><span>{rm(order.shippingFee)}</span></div>
      {order.tax > 0 && <div className="sum-row"><span>SST</span><span>{rm(order.tax)}</span></div>}
      <div className="sum-row total"><span>Total ({PAYMENT_LABELS[order.paymentMethod]})</span><span>{rm(order.total)}</span></div>

      <h4>History</h4>
      <ul className="history">
        {order.statusHistory.map((h) => <li key={h._id}><b>{h.status}</b> — {fmtDate(h.at, true)}{h.note ? ` · ${h.note}` : ''}</li>)}
      </ul>

      {final ? (
        <p className="muted">This order is {order.status} and can no longer be changed.</p>
      ) : (
        <form className="status-form" onSubmit={update}>
          <select required value={status} onChange={(e) => setStatus(e.target.value)} aria-label="New status">
            <option value="">Update status…</option>
            {nextOptions.map((s) => <option key={s}>{s}</option>)}
          </select>
          <input placeholder="Note (e.g. courier & tracking no.)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className={`btn ${status === 'Cancelled' ? 'btn-danger' : 'btn-primary'}`}>Update</button>
        </form>
      )}
    </Modal>
  );
}

export default function AdminOrders() {
  const { toast } = useApp();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(() => {
    api(`/admin/orders${qs({ status, q, page })}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [status, q, page, toast]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div>
      <div className="page-head"><h1 className="h2">Orders {data && <span className="muted small">({data.total})</span>}</h1></div>
      <div className="tabs">
        {['', ...STATUSES].map((s) => (
          <button type="button" key={s || 'all'} className={status === s ? 'active' : ''} onClick={() => { setStatus(s); setPage(1); }}>{s || 'All'}</button>
        ))}
      </div>
      <div className="toolbar">
        <input placeholder="Search by order number…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search orders" />
      </div>
      {!data ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o._id}>
                  <td><b>#{o.orderNumber}</b><div className="muted small">{fmtDate(o.createdAt, true)}</div></td>
                  <td>{o.user ? o.user.name : '—'}<div className="muted small">{o.shippingAddress.state}</div></td>
                  <td>{o.items.reduce((s, i) => s + i.qty, 0)}</td>
                  <td>{rm(o.total)}</td>
                  <td>{o.paymentMethod}<div><Badge>{o.paymentStatus}</Badge></div></td>
                  <td><Badge>{o.status}</Badge></td>
                  <td><button type="button" className="btn btn-sm" onClick={() => setOpenId(o._id)}>Manage</button></td>
                </tr>
              ))}
              {!data.orders.length && <tr><td colSpan={7} className="muted center">No orders</td></tr>}
            </tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </div>
      )}
      {openId && <OrderModal id={openId} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}
