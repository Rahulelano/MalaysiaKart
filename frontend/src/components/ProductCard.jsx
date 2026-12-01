import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { rm, discountPct } from '../utils/format';
import { ProductImage, Stars } from './ui';

export default function ProductCard({ product }) {
  const { user, toggleWishlist, toast } = useApp();
  const navigate = useNavigate();
  const off = discountPct(product.price, product.mrp);
  const wished = !!user && (user.wishlist || []).some((id) => String(id) === String(product._id));

  const onWish = async (e) => {
    e.preventDefault();
    if (!user) return navigate('/login');
    try {
      const added = await toggleWishlist(product._id);
      toast(added ? 'Added to wishlist' : 'Removed from wishlist');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <Link to={`/product/${product.slug}`} className="pcard">
      <button type="button" className={`wish ${wished ? 'on' : ''}`} onClick={onWish} aria-label="Toggle wishlist">
        {wished ? '♥' : '♡'}
      </button>
      <ProductImage product={product} />
      <div className="pcard-body">
        <div className="pcard-name" title={product.name}>{product.name}</div>
        <Stars value={product.rating} count={product.numReviews} />
        {product.variants && product.variants.length > 0 && (
          <div className="card-colours" aria-label={`${product.variants.length} colours`}>
            {product.variants.slice(0, 5).map((v) => <span key={v._id} className="cdot" style={{ background: v.hex || '#ccc' }} title={v.name} />)}
            <span className="muted small">{product.variants.length} colour{product.variants.length > 1 ? 's' : ''}</span>
          </div>
        )}
        <div className="price-row">
          <span className="price">{rm(product.price)}</span>
          {off > 0 && (
            <>
              <span className="mrp">{rm(product.mrp)}</span>
              <span className="off">{off}% off</span>
            </>
          )}
        </div>
        {product.stock === 0 && <div className="oos">Out of stock</div>}
        {product.stock > 0 && product.stock <= 5 && <div className="hurry">Only {product.stock} left!</div>}
      </div>
    </Link>
  );
}
