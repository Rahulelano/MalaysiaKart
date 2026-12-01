import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken, setToken } from '../utils/api';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

const EMPTY_CART = { items: [], subtotal: 0, mrpTotal: 0, savings: 0, count: 0 };

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [cart, setCart] = useState(EMPTY_CART);
  const [settings, setSettings] = useState(null);
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);

  const toast = useCallback((message, type = 'success') => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!getToken()) return setCart(EMPTY_CART);
    try {
      setCart(await api('/cart'));
    } catch {
      setCart(EMPTY_CART);
    }
  }, []);

  useEffect(() => {
    api('/settings').then(setSettings).catch(() => {});
    if (!getToken()) {
      setAuthReady(true);
      return;
    }
    api('/auth/me')
      .then((u) => {
        setUser(u);
        return refreshCart();
      })
      .catch(() => setToken(null))
      .finally(() => setAuthReady(true));
  }, [refreshCart]);

  const handleAuth = useCallback(
    async (path, body) => {
      const data = await api(path, { method: 'POST', body });
      setToken(data.token);
      setUser(data.user);
      await refreshCart();
      return data.user;
    },
    [refreshCart]
  );

  // Used by seller registration, which returns its own token
  const setTokenAndUser = useCallback(
    async (token, u) => {
      setToken(token);
      setUser(u);
      await refreshCart();
    },
    [refreshCart]
  );

  const login = useCallback((email, password) => handleAuth('/auth/login', { email, password }), [handleAuth]);
  const register = useCallback((body) => handleAuth('/auth/register', body), [handleAuth]);
  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setCart(EMPTY_CART);
  }, []);

  const cartAction = useCallback(
    async (path, method, body) => {
      const data = await api(path, { method, body });
      setCart(data);
      return data;
    },
    []
  );

  // variantId = chosen colour (null for products without colours)
  const addToCart = useCallback((productId, qty = 1, variantId = null) => cartAction('/cart', 'POST', { productId, qty, variantId }), [cartAction]);
  const updateCartQty = useCallback((productId, qty, variantId = null) => cartAction(`/cart/${productId}`, 'PUT', { qty, variantId }), [cartAction]);
  const removeFromCart = useCallback((productId, variantId = null) => cartAction(`/cart/${productId}${variantId ? `?variantId=${variantId}` : ''}`, 'DELETE'), [cartAction]);

  const toggleWishlist = useCallback(
    async (productId) => {
      const data = await api(`/users/wishlist/${productId}`, { method: 'POST' });
      setUser((u) => (u ? { ...u, wishlist: data.wishlist } : u));
      return data.added;
    },
    []
  );

  const isAdmin = !!user && (user.role === 'admin' || user.role === 'superadmin');
  const isSuperAdmin = !!user && user.role === 'superadmin';
  const isVendor = !!user && user.role === 'vendor';

  const value = useMemo(
    () => ({
      user, setUser, authReady, login, register, logout, isAdmin, isSuperAdmin, isVendor, setTokenAndUser,
      cart, refreshCart, addToCart, updateCartQty, removeFromCart, toggleWishlist,
      settings, setSettings, toast,
    }),
    [user, authReady, login, register, logout, isAdmin, isSuperAdmin, isVendor, setTokenAndUser, cart, refreshCart, addToCart, updateCartQty, removeFromCart, toggleWishlist, settings, toast]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}
