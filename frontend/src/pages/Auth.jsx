import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';

function useNext() {
  const [params] = useSearchParams();
  const next = params.get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="container">
      <div className="auth panel">
        <div className="auth-side">
          <h2>{title}</h2>
          <p>{subtitle}</p>
          <div className="auth-art">🛍️</div>
        </div>
        <div className="auth-form">{children}</div>
      </div>
    </div>
  );
}

export function Login() {
  const { login, user, toast } = useApp();
  const navigate = useNavigate();
  const next = useNext();
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next || '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const u = await login(f.email, f.password);
      toast(`Welcome back, ${u.name.split(' ')[0]}!`);
      const isStaff = u.role === 'admin' || u.role === 'superadmin';
      navigate(next || (isStaff ? '/admin' : u.role === 'vendor' ? '/seller' : '/'), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Login" subtitle="Get access to your Orders, Wishlist and Recommendations">
      <form className="form" onSubmit={submit}>
        <label>Email<input type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label>Password<input type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-buy block" disabled={busy}>{busy ? 'Logging in…' : 'Login'}</button>
        <p className="center small">New to Malaysia Kart? <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p>
        <p className="center small muted">Are you a seller? <Link to="/seller/login">Seller login</Link></p>
      </form>
    </AuthShell>
  );
}

export function Register() {
  const { register, user, toast } = useApp();
  const navigate = useNavigate();
  const next = useNext();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next || '/'} replace />;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (f.password !== f.confirm) return setError('Passwords do not match');
    setBusy(true);
    setError('');
    try {
      await register({ name: f.name, email: f.email, phone: f.phone, password: f.password });
      toast('Account created — selamat datang!');
      navigate(next || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Looks like you're new here!" subtitle="Sign up with your email to get started">
      <form className="form" onSubmit={submit}>
        <label>Full name<input required value={f.name} onChange={set('name')} autoComplete="name" /></label>
        <label>Email<input type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></label>
        <label>Mobile (optional)<input value={f.phone} onChange={set('phone')} placeholder="012-3456789" autoComplete="tel" /></label>
        <label>Password<input type="password" required minLength={6} value={f.password} onChange={set('password')} autoComplete="new-password" /></label>
        <label>Confirm password<input type="password" required minLength={6} value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-buy block" disabled={busy}>{busy ? 'Creating account…' : 'Continue'}</button>
        <p className="center small">Existing user? <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Log in</Link></p>
      </form>
    </AuthShell>
  );
}
