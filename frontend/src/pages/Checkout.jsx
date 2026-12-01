import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { useApp } from '../context/AppContext';
import { rm, PAYMENT_LABELS } from '../utils/format';
import AddressForm from '../components/AddressForm';
import { Empty, ProductImage } from '../components/ui';

export default function Checkout() {
  const { user, setUser, cart, refreshCart, toast, settings } = useApp();
  const navigate = useNavigate();
  const [addressId, setAddressId] = useState('');
  const [adding, setAdding] = useState(false);
  const [payment, setPayment] = useState('COD');
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState('');
  const [offers, setOffers] = useState([]);
  const [totals, setTotals] = useState(null);
  const [placing, setPlacing] = useState(false);

  const addresses = (user && user.addresses) || [];
  const selected = addresses.find((a) => a._id === addressId);

  useEffect(() => {
    refreshCart();
    api('/coupons/available').then(setOffers).catch(() => {});
  }, [refreshCart]);

  useEffect(() => {
    if (!addressId && addresses.length) setAddressId((addresses.find((a) => a.isDefault) || addresses[0])._id);
    if (!addresses.length) setAdding(true);
  }, [addresses, addressId]);

  useEffect(() => {
    if (settings && !settings.codEnabled && payment === 'COD') setPayment('FPX');
  }, [settings, payment]);

  useEffect(() => {
    if (!cart.items.length) return;
    api('/orders/preview', { method: 'POST', body: { state: selected && selected.state, couponCode: coupon || undefined } })
      .then(setTotals)
      .catch((err) => {
        toast(err.message, 'error');
        setCoupon('');
      });
  }, [cart.subtotal, cart.items.length, selected, coupon, toast]);

  const applyCoupon = async (code) => {
    try {
      const res = await api('/coupons/validate', { method: 'POST', body: { code } });
      setCoupon(res.code);
      setCouponInput(res.code);
      toast(`Coupon applied: you save ${rm(res.discount)}`);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const saveAddress = async (f) => {
    const list = await api('/users/addresses', { method: 'POST', body: f });
    setUser({ ...user, addresses: list });
    setAddressId(list[list.length - 1]._id);
    setAdding(false);
  };

  const placeOrder = async () => {
    if (!selected) return toast('Please select a delivery address', 'error');
    setPlacing(true);
    try {
      const order = await api('/orders', { method: 'POST', body: { addressId: selected._id, paymentMethod: payment, couponCode: coupon || undefined } });
      await refreshCart();
      navigate(`/orders/${order._id}?placed=1`, { replace: true });
    } catch (err) {
      toast(err.message, 'error');
      refreshCart();
    } finally {
      setPlacing(false);
    }
  };

  if (!cart.items.length) {
    return (
      <div className="container"><div className="panel">
        <Empty title="Nothing to checkout"><Link to="/products" className="btn btn-primary">Continue shopping</Link></Empty>
      </div></div>
    );
  }

  return (
    <div className="container cart-layout">
      <div>
        <section className="panel step">
          <h2 className="step-title"><span className="step-no">1</span> Delivery address</h2>
          {addresses.map((a) => (
            <label key={a._id} className={`addr-option ${addressId === a._id ? 'on' : ''}`}>
              <input type="radio" name="addr" checked={addressId === a._id} onChange={() => setAddressId(a._id)} />
              <div>
                <b>{a.fullName}</b> <span className="tag">{a.label}</span> <b>{a.phone}</b>
                <div>{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} - <b>{a.postcode}</b></div>
              </div>
            </label>
          ))}
          {adding ? (
            <div className="addr-new">
              <AddressForm onSubmit={saveAddress} onCancel={addresses.length ? () => setAdding(false) : undefined} submitLabel="Save and deliver here" />
            </div>
          ) : (
            <button type="button" className="link-btn" onClick={() => setAdding(true)}>+ Add a new address</button>
          )}
        </section>

        <section className="panel step">
          <h2 className="step-title"><span className="step-no">2</span> Order summary</h2>
          {cart.items.map(({ product: p, variant: v, qty, lineTotal, unitPrice, image }) => (
            <div key={`${p._id}-${v ? v._id : ''}`} className="mini-item">
              <ProductImage product={{ ...p, images: image ? [image] : [] }} size="sm" className="mini-thumb" tint={v && v.hex} />
              <div className="grow"><div>{p.name}</div><div className="muted small">{v ? `Colour: ${v.name} · ` : ''}Qty {qty} × {rm(unitPrice)}</div></div>
              <b>{rm(lineTotal)}</b>
            </div>
          ))}
        </section>

        <section className="panel step">
          <h2 className="step-title"><span className="step-no">3</span> Payment options</h2>
          {Object.entries(PAYMENT_LABELS).map(([k, label]) => {
            const disabled = k === 'COD' && settings && !settings.codEnabled;
            return (
              <label key={k} className={`pay-option ${payment === k ? 'on' : ''} ${disabled ? 'disabled' : ''}`}>
                <input type="radio" name="pay" value={k} disabled={disabled} checked={payment === k} onChange={() => setPayment(k)} />
                {label}
                {disabled && <span className="muted small"> (unavailable)</span>}
              </label>
            );
          })}
          {payment !== 'COD' && <p className="note small">Demo mode: online payments are simulated as successful. Connect a gateway (e.g. Billplz, iPay88, Stripe) before going live.</p>}
        </section>
      </div>

      <aside className="panel summary">
        <h3 className="summary-title">Price details</h3>
        <form className="coupon" onSubmit={(e) => { e.preventDefault(); if (couponInput.trim()) applyCoupon(couponInput.trim()); }}>
          <input placeholder="Coupon code" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} aria-label="Coupon code" />
          {coupon ? (
            <button type="button" className="btn btn-sm" onClick={() => { setCoupon(''); setCouponInput(''); }}>Remove</button>
          ) : (
            <button className="btn btn-sm">Apply</button>
          )}
        </form>
        {!coupon && offers.length > 0 && (
          <div className="offer-chips">
            {offers.map((o) => (
              <button type="button" key={o.code} className="chip" onClick={() => applyCoupon(o.code)} title={o.description}>{o.code}</button>
            ))}
          </div>
        )}
        {totals && (
          <>
            <div className="sum-row"><span>Items ({cart.count})</span><span>{rm(totals.itemsTotal)}</span></div>
            {totals.discount > 0 && <div className="sum-row green"><span>Coupon ({coupon})</span><span>− {rm(totals.discount)}</span></div>}
            <div className="sum-row"><span>Delivery {selected && ['Sabah', 'Sarawak', 'W.P. Labuan'].includes(selected.state) ? '(East MY)' : ''}</span><span>{totals.shippingFee ? rm(totals.shippingFee) : <span className="green">FREE</span>}</span></div>
            {totals.tax > 0 && <div className="sum-row"><span>SST ({settings && settings.taxRate}%)</span><span>{rm(totals.tax)}</span></div>}
            <div className="sum-row total"><span>Amount payable</span><span>{rm(totals.total)}</span></div>
          </>
        )}
        <button type="button" className="btn btn-buy block" disabled={placing || !selected} onClick={placeOrder}>
          {placing ? 'Placing order…' : payment === 'COD' ? 'Confirm Order' : `Pay ${totals ? rm(totals.total) : ''}`}
        </button>
        <p className="muted small center">🔒 Safe and secure payments</p>
      </aside>
    </div>
  );
}
