import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { api } from '../utils/api';

export default function Header() {
  const { user, cart, logout, isAdmin, isVendor, settings } = useApp();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [menuOpen, setMenuOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const navigate = useNavigate();
  const menuRef = useRef(null);

  useEffect(() => {
    setQ(params.get('q') || '');
  }, [params]);
  useEffect(() => {
    api('/categories').then(setCategories).catch(() => {});
  }, []);
  useEffect(() => {
    const close = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    navigate(q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : '/products');
  };

  return (
    <header className="header">
      {settings && settings.announcement && <div className="announce">{settings.announcement}</div>}
      <div className="header-main container">
        <Link to="/" className="logo" aria-label="Malaysia Kart home">
          <span className="logo-mark">🛒</span>
          <span>
            <span className="logo-text">Malaysia<b>Kart</b></span>
            <span className="logo-sub">Explore <i>Plus</i> ✦</span>
          </span>
        </Link>
        <form className="search" onSubmit={submit} role="search">
          <input
            type="search"
            placeholder="Search for products, brands and more"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search products"
          />
          <button type="submit" aria-label="Search">🔍</button>
        </form>
        <nav className="header-actions">
          {user ? (
            <div className="account" ref={menuRef}>
              <button type="button" className="hbtn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen}>
                👤 <span className="hide-sm">{user.name.split(' ')[0]}</span> ▾
              </button>
              {menuOpen && (
                <div className="dropdown" onClick={() => setMenuOpen(false)}>
                  <Link to="/account">My Account</Link>
                  <Link to="/account/orders">My Orders</Link>
                  <Link to="/account/wishlist">Wishlist</Link>
                  <Link to="/account/notifications">Notifications</Link>
                  {isVendor ? <Link to="/seller" className="dd-admin">Seller Dashboard</Link> : !isAdmin && <Link to="/seller/register">Become a Seller</Link>}
                  {isAdmin && (
                    <Link to="/admin" className="dd-admin">
                      {user.role === 'superadmin' ? 'Super Admin Panel' : 'Admin Panel'}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      navigate('/');
                    }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="hbtn login-btn">Login</Link>
          )}
          {!isVendor && !isAdmin && <Link to="/seller/register" className="hbtn hide-md">🏪 Become a Seller</Link>}
          <Link to="/cart" className="hbtn cart-btn" aria-label={`Cart, ${cart.count} items`}>
            🛒 <span className="hide-sm">Cart</span>
            {cart.count > 0 && <span className="cart-count">{cart.count}</span>}
          </Link>
        </nav>
      </div>
      <div className="catbar">
        <div className="container catbar-inner">
          {categories.map((c) => (
            <NavLink key={c._id} to={`/category/${c.slug}`}>
              <span aria-hidden="true">{c.icon}</span> {c.name}
            </NavLink>
          ))}
        </div>
      </div>
    </header>
  );
}
