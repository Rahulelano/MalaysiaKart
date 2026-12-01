import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api';
import { rm, fmtDate } from '../utils/format';
import { Badge, Empty, Loader } from '../components/ui';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  useEffect(() => {
    api('/orders/mine').then(setOrders).catch(() => setOrders([]));
  }, []);

  if (!orders) return <Loader />;
  return (
    <div>
      <h2>My Orders</h2>
      {orders.length === 0 ? (
        <Empty icon="📦" title="No orders yet"><Link to="/products" className="btn btn-primary">Start shopping</Link></Empty>
      ) : (
        orders.map((o) => (
          <Link to={`/orders/${o._id}`} key={o._id} className="order-card">
            <div className="order-card-head">
              <div><b>#{o.orderNumber}</b><div className="muted small">Placed on {fmtDate(o.createdAt, true)}</div></div>
              <Badge>{o.status}</Badge>
            </div>
            <div className="order-card-items">
              {o.items.slice(0, 3).map((i) => <div key={i._id} className="small">{i.qty} × {i.name}{i.variantName ? ` (${i.variantName})` : ''}</div>)}
              {o.items.length > 3 && <div className="muted small">+{o.items.length - 3} more</div>}
            </div>
            <div className="order-card-foot"><span className="muted small">{o.paymentMethod} · {o.paymentStatus}</span><b>{rm(o.total)}</b></div>
          </Link>
        ))
      )}
    </div>
  );
}
