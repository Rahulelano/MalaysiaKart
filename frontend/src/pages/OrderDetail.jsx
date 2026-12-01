import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../utils/api';
import { useApp } from '../context/AppContext';
import { rm, fmtDate, ORDER_FLOW, PAYMENT_LABELS } from '../utils/format';
import { Badge, Empty, Loader } from '../components/ui';

export function Timeline({ order }) {
  if (order.status === 'Cancelled') {
    return (
      <div className="timeline cancelled">
        <div className="tl-step done"><span className="dot" />Ordered<small>{fmtDate(order.createdAt, true)}</small></div>
        <div className="tl-step done red"><span className="dot" />Cancelled<small>{fmtDate(order.cancelledAt, true)}</small></div>
      </div>
    );
  }
  const idx = ORDER_FLOW.indexOf(order.status);
  const when = (s) => {
    const h = order.statusHistory.find((x) => x.status === s);
    return h ? fmtDate(h.at, true) : '';
  };
  return (
    <div className="timeline">
      {ORDER_FLOW.map((s, i) => (
        <div key={s} className={`tl-step ${i <= idx ? 'done' : ''}`}>
          <span className="dot" />
          {s}
          <small>{when(s)}</small>
        </div>
      ))}
    </div>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { toast } = useApp();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/orders/${id}`).then(setOrder).catch((e) => setError(e.message));
  }, [id]);

  const cancel = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Cancel this order?')) return;
    try {
      setOrder(await api(`/orders/${id}/cancel`, { method: 'PUT', body: { reason: 'Cancelled by customer' } }));
      toast('Order cancelled');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  if (error) return <div className="container"><Empty icon="📦" title={error}><Link to="/account/orders" className="btn">Back to orders</Link></Empty></div>;
  if (!order) return <Loader />;
  const a = order.shippingAddress;

  return (
    <div className="container narrow">
      {params.get('placed') && (
        <div className="panel success-banner">
          <div className="success-icon">✔</div>
          <div>
            <h2>Order placed successfully!</h2>
            <p>Thank you for shopping with Malaysia Kart. Your order number is <b>#{order.orderNumber}</b>.</p>
          </div>
        </div>
      )}
      <div className="panel">
        <div className="order-card-head">
          <div><h1 className="h2">Order #{order.orderNumber}</h1><div className="muted small">Placed on {fmtDate(order.createdAt, true)}</div></div>
          <Badge>{order.status}</Badge>
        </div>
        <Timeline order={order} />
        {['Pending', 'Confirmed', 'Packed'].includes(order.status) && (
          <button type="button" className="btn btn-danger btn-sm" onClick={cancel}>Cancel order</button>
        )}
        {order.cancelReason && <p className="muted small">Reason: {order.cancelReason}</p>}
      </div>
      <div className="two-col">
        <div className="panel">
          <h3>Delivery address</h3>
          <p><b>{a.fullName}</b><br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.postcode}<br />📞 {a.phone}</p>
        </div>
        <div className="panel">
          <h3>Payment</h3>
          <p>{PAYMENT_LABELS[order.paymentMethod]}<br />Status: <Badge>{order.paymentStatus}</Badge></p>
        </div>
      </div>
      <div className="panel">
        <h3>Items</h3>
        {order.items.map((i) => (
          <div key={i._id} className="mini-item">
            <div className="grow"><div>{i.name}</div><div className="muted small">{i.variantName ? `Colour: ${i.variantName} · ` : ''}Qty {i.qty} × {rm(i.price)} · Sold by {i.vendorName || 'Malaysia Kart'}</div></div>
            <b>{rm(i.price * i.qty)}</b>
          </div>
        ))}
        <div className="sum-row"><span>Items total</span><span>{rm(order.itemsTotal)}</span></div>
        {order.discount > 0 && <div className="sum-row green"><span>Coupon {order.couponCode}</span><span>− {rm(order.discount)}</span></div>}
        <div className="sum-row"><span>Delivery</span><span>{order.shippingFee ? rm(order.shippingFee) : 'FREE'}</span></div>
        {order.tax > 0 && <div className="sum-row"><span>SST</span><span>{rm(order.tax)}</span></div>}
        <div className="sum-row total"><span>Total</span><span>{rm(order.total)}</span></div>
      </div>
      <Link to="/account/orders" className="btn">← All orders</Link>
    </div>
  );
}
