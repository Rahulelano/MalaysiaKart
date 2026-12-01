import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';

export default function Footer() {
  const { settings } = useApp();
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <h4>About</h4>
          <p>{(settings && settings.siteName) || 'Malaysia Kart'} — Malaysia&apos;s friendly online marketplace. Delivering nationwide from Perlis to Sabah.</p>
        </div>
        <div>
          <h4>Shop</h4>
          <Link to="/products">All products</Link>
          <Link to="/products?featured=true">Top deals</Link>
          <Link to="/account/orders">Track order</Link>
          <Link to="/seller/register">Sell on Malaysia Kart</Link>
          <Link to="/seller/login">Seller login</Link>
        </div>
        <div>
          <h4>Help</h4>
          <span>Payments: FPX, Cards, eWallets, COD</span>
          <span>Shipping: Peninsular &amp; East Malaysia</span>
          <span>Returns within 7 days</span>
        </div>
        <div>
          <h4>Contact</h4>
          <span>{settings && settings.supportEmail}</span>
          <span>{settings && settings.supportPhone}</span>
        </div>
      </div>
      <div className="footer-bottom">© {new Date().getFullYear()} Malaysia Kart. All prices in Ringgit Malaysia (RM).</div>
    </footer>
  );
}
