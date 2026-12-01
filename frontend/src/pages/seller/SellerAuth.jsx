import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../utils/api';
import { useApp } from '../../context/AppContext';

const PERKS = [
  ['🛍️', 'Reach shoppers across all 13 states and 3 federal territories'],
  ['📦', 'Simple dashboard to list products and track orders'],
  ['💸', 'Low commission and fast payouts'],
  ['✅', 'Every seller is verified by our team for buyer trust'],
];

function SellerShell({ title, children }) {
  return (
    <div className="container">
      <div className="seller-auth panel">
        <div className="seller-side">
          <h2>Sell on Malaysia Kart</h2>
          <ul className="perks">{PERKS.map(([i, t]) => <li key={t}><span>{i}</span>{t}</li>)}</ul>
        </div>
        <div className="seller-form">
          <h2>{title}</h2>
          {children}
        </div>
      </div>
    </div>
  );
}

export function ShopFields({ f, set, states }) {
  return (
    <>
      <label className="span2">Shop name<input required minLength={3} value={f.shopName} onChange={set('shopName')} placeholder="e.g. Kedai Batik Siti" /></label>
      <label>Business phone<input required value={f.phone} onChange={set('phone')} placeholder="012-3456789" /></label>
      <label>SSM / business reg. no. (optional)<input value={f.businessRegNo} onChange={set('businessRegNo')} placeholder="202301012345" /></label>
      <label className="span2">Business address<input value={f.line1} onChange={set('line1')} /></label>
      <label>City<input value={f.city} onChange={set('city')} /></label>
      <label>Postcode<input value={f.postcode} onChange={set('postcode')} maxLength={5} inputMode="numeric" /></label>
      <label className="span2">State
        <select value={f.state} onChange={set('state')}>
          <option value="">Select state</option>
          {states.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label className="span2">What will you sell?<textarea rows={3} value={f.description} onChange={set('description')} placeholder="Tell us about your shop and products" /></label>
    </>
  );
}

export const shopBody = (f) => ({
  shopName: f.shopName, phone: f.phone, businessRegNo: f.businessRegNo, description: f.description,
  address: { line1: f.line1, city: f.city, state: f.state, postcode: f.postcode },
});

export function SellerRegister() {
  const { user, settings, setTokenAndUser, toast } = useApp();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '', shopName: '', phone: '', businessRegNo: '', line1: '', city: '', state: '', postcode: '', description: '', agree: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!user && f.password !== f.confirm) return setError('Passwords do not match');
    if (f.postcode && !/^\d{5}$/.test(f.postcode)) return setError('Postcode must be 5 digits');
    setBusy(true);
    try {
      if (user) {
        await api('/vendors/apply', { method: 'POST', body: shopBody(f) });
      } else {
        const res = await api('/vendors/register', { method: 'POST', body: { name: f.name, email: f.email, password: f.password, ...shopBody(f) } });
        await setTokenAndUser(res.token, res.user);
      }
      toast('Application submitted! Our team will verify your shop.');
      navigate('/seller', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (user && ['admin', 'superadmin'].includes(user.role)) {
    return <SellerShell title="Staff account"><p className="muted">Admin accounts cannot apply as sellers. Use a separate account.</p></SellerShell>;
  }

  return (
    <SellerShell title={user ? 'Apply to become a seller' : 'Create your seller account'}>
      <form className="form grid2" onSubmit={submit}>
        {!user && (
          <>
            <label className="span2">Your full name<input required value={f.name} onChange={set('name')} autoComplete="name" /></label>
            <label className="span2">Email<input type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></label>
            <label>Password<input type="password" required minLength={6} value={f.password} onChange={set('password')} autoComplete="new-password" /></label>
            <label>Confirm password<input type="password" required minLength={6} value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></label>
          </>
        )}
        {user && <p className="span2 muted">Applying as <b>{user.name}</b> ({user.email})</p>}
        <ShopFields f={f} set={set} states={(settings && settings.states) || []} />
        <label className="check span2"><input type="checkbox" required checked={f.agree} onChange={set('agree')} /> I confirm the details are correct and agree to the seller terms.</label>
        {error && <p className="error span2">{error}</p>}
        <div className="span2">
          <button className="btn btn-buy block" disabled={busy}>{busy ? 'Submitting…' : 'Submit for verification'}</button>
        </div>
        {!user && <p className="span2 center small">Already a seller? <Link to="/seller/login">Seller login</Link></p>}
      </form>
    </SellerShell>
  );
}

export function SellerLogin() {
  const { login, toast } = useApp();
  const navigate = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const u = await login(f.email, f.password);
      toast(`Welcome, ${u.name.split(' ')[0]}!`);
      navigate('/seller', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SellerShell title="Seller login">
      <form className="form" onSubmit={submit}>
        <label>Email<input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></label>
        <label>Password<input type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary block" disabled={busy}>{busy ? 'Logging in…' : 'Login to Seller Hub'}</button>
        <p className="center small">New seller? <Link to="/seller/register">Start selling</Link></p>
      </form>
    </SellerShell>
  );
}
