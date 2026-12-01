import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import { RequireAuth, RequireRole } from './components/ui';
import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import { ProfileInfo, AddressBook, ChangePassword } from './pages/Profile';
import { AccountLayout, AccountOverview, MyReviews, Notifications, MyCoupons } from './pages/Account';
import Shop from './pages/Shop';
import { SellerRegister, SellerLogin } from './pages/seller/SellerAuth';
import { SellerLayout, SellerDashboard, SellerProducts, SellerOrders, SellerShop } from './pages/seller/SellerHub';
import AdminVendors from './pages/admin/AdminVendors';
import AdminBanners from './pages/admin/AdminBanners';
import Wishlist from './pages/Wishlist';
import { Login, Register } from './pages/Auth';
import NotFound from './pages/NotFound';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import AdminProducts from './pages/admin/AdminProducts';
import AdminCategories from './pages/admin/AdminCategories';
import AdminOrders from './pages/admin/AdminOrders';
import AdminCustomers from './pages/admin/AdminCustomers';
import AdminCoupons from './pages/admin/AdminCoupons';
import { SuperStaff, SuperUsers, SuperSettings, SuperActivity } from './pages/admin/SuperAdmin';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  // Admin & seller dashboards use their own full-screen layout (seller sign-up pages keep the store header)
  const inAdmin = pathname.startsWith('/admin') || (pathname.startsWith('/seller') && !['/seller/login', '/seller/register'].includes(pathname));
  return (
    <>
      <ScrollToTop />
      {!inAdmin && <Header />}
      <main className={inAdmin ? '' : 'main'}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/category/:slug" element={<Products />} />
          <Route path="/product/:slug" element={<ProductDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/cart" element={<RequireAuth><Cart /></RequireAuth>} />
          <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
          <Route path="/orders/:id" element={<RequireAuth><OrderDetail /></RequireAuth>} />
          <Route path="/account" element={<RequireAuth><AccountLayout /></RequireAuth>}>
            <Route index element={<AccountOverview />} />
            <Route path="orders" element={<Orders />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="reviews" element={<MyReviews />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="coupons" element={<MyCoupons />} />
            <Route path="profile" element={<ProfileInfo />} />
            <Route path="addresses" element={<AddressBook />} />
            <Route path="password" element={<ChangePassword />} />
          </Route>
          <Route path="/orders" element={<Navigate to="/account/orders" replace />} />
          <Route path="/profile" element={<Navigate to="/account/profile" replace />} />
          <Route path="/wishlist" element={<Navigate to="/account/wishlist" replace />} />
          <Route path="/shop/:slug" element={<Shop />} />
          <Route path="/seller/register" element={<SellerRegister />} />
          <Route path="/seller/login" element={<SellerLogin />} />
          <Route path="/seller" element={<SellerLayout />}>
            <Route index element={<SellerDashboard />} />
            <Route path="products" element={<SellerProducts />} />
            <Route path="orders" element={<SellerOrders />} />
            <Route path="shop" element={<SellerShop />} />
          </Route>
          <Route path="/admin" element={<RequireRole role="admin"><AdminLayout /></RequireRole>}>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="coupons" element={<AdminCoupons />} />
            <Route path="vendors" element={<AdminVendors />} />
            <Route path="banners" element={<AdminBanners />} />
            <Route path="staff" element={<RequireRole role="superadmin"><SuperStaff /></RequireRole>} />
            <Route path="users" element={<RequireRole role="superadmin"><SuperUsers /></RequireRole>} />
            <Route path="settings" element={<RequireRole role="superadmin"><SuperSettings /></RequireRole>} />
            <Route path="activity" element={<RequireRole role="superadmin"><SuperActivity /></RequireRole>} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!inAdmin && <Footer />}
    </>
  );
}
