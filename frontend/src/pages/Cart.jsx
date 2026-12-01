import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { rm, discountPct } from '../utils/format';
import { Empty, ProductImage } from '../components/ui';

export default function Cart() {
  const { cart, refreshCart, updateCartQty, removeFromCart, toast, settings } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const run = async (id, fn) => {
    setBusy(id);
    try {
      await fn();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  if (!cart.items.length) {
    return (
      <div className="container">
        <div className="panel">
          <Empty icon="🛒" title="Your cart is empty!">
            <p className="muted">Add items to it now.</p>
            <Link to="/products" className="btn btn-primary">Shop now</Link>
          </Empty>
        </div>
      </div>
    );
  }

  const freeLeft = settings ? settings.freeShippingThreshold - cart.subtotal : 0;
  const hasStockIssue = cart.items.some((i) => !i.inStock);

  return (
    <div className="container cart-layout">
      <section className="panel">
        <h1 className="h2">My Cart ({cart.count})</h1>
        {freeLeft > 0 && <div className="note">Add {rm(freeLeft)} more for <b>free delivery</b> 🚚</div>}
        {cart.items.map(({ product: p, variant: v, qty, lineTotal, inStock, unitPrice, mrp, image, stock }) => {
          const key = `${p._id}-${v ? v._id : ''}`;
          const vid = v ? v._id : null;
          const href = `/product/${p.slug}${v ? `?color=${encodeURIComponent(v.name)}` : ''}`;
          return (
            <div key={key} className="cart-item">
              <Link to={href} className="cart-thumb"><ProductImage product={{ ...p, images: image ? [image] : [] }} size="sm" tint={v && v.hex} /></Link>
              <div className="cart-info">
                <Link to={href} className="cart-name">{p.name}</Link>
                <div className="muted small">
                  {v && <span className="line-colour"><span className="cdot" style={{ background: v.hex || '#ccc' }} />Colour: <b>{v.name}</b> · </span>}
                  {p.brand}
                </div>
                <div className="price-row">
                  <span className="price">{rm(unitPrice)}</span>
                  {discountPct(unitPrice, mrp) > 0 && <><span className="mrp">{rm(mrp)}</span><span className="off">{discountPct(unitPrice, mrp)}% off</span></>}
                </div>
                {!inStock && <div className="oos">Only {stock} available{v ? ` in ${v.name}` : ''} — please reduce quantity</div>}
                <div className="row gap">
                  <div className="qty">
                    <button type="button" disabled={busy === key || qty <= 1} onClick={() => run(key, () => updateCartQty(p._id, qty - 1, vid))} aria-label="Decrease">−</button>
                    <span>{qty}</span>
                    <button type="button" disabled={busy === key || qty >= stock} onClick={() => run(key, () => updateCartQty(p._id, qty + 1, vid))} aria-label="Increase">+</button>
                  </div>
                  <button type="button" className="link-btn" onClick={() => run(key, () => removeFromCart(p._id, vid))}>REMOVE</button>
                </div>
              </div>
              <div className="cart-line">{rm(lineTotal)}</div>
            </div>
          );
        })}
        <div className="cart-footer">
          <button type="button" className="btn btn-buy" disabled={hasStockIssue} onClick={() => navigate('/checkout')}>Place Order</button>
        </div>
      </section>
      <aside className="panel summary">
        <h3 className="summary-title">Price details</h3>
        <div className="sum-row"><span>Price ({cart.count} items)</span><span>{rm(cart.mrpTotal)}</span></div>
        <div className="sum-row green"><span>Discount</span><span>− {rm(cart.savings)}</span></div>
        <div className="sum-row"><span>Delivery</span><span className="muted">Calculated at checkout</span></div>
        <div className="sum-row total"><span>Total</span><span>{rm(cart.subtotal)}</span></div>
        {cart.savings > 0 && <p className="green small">You will save {rm(cart.savings)} on this order</p>}
      </aside>
    </div>
  );
}
