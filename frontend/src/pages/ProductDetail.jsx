import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, mediaUrl } from '../utils/api';
import { useApp } from '../context/AppContext';
import { rm, discountPct, fmtDate } from '../utils/format';
import { Loader, Empty, ProductImage, Stars } from '../components/ui';
import ProductCard from '../components/ProductCard';

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, addToCart, toggleWishlist, toast, settings } = useApp();
  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState({ rating: 5, comment: '' });
  const [params, setParams] = useSearchParams();
  const [colourId, setColourId] = useState(null);

  const load = () => {
    setLoading(true);
    api(`/products/${slug}`)
      .then((d) => {
        setP(d);
        setNotFound(false);
        // Pre-select ?color=Name, else the first colour that is in stock
        const vs = d.variants || [];
        const wanted = params.get('color');
        const pick = vs.find((v) => wanted && v.name.toLowerCase() === wanted.toLowerCase()) || vs.find((v) => v.stock > 0) || vs[0];
        setColourId(pick ? pick._id : null);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    setImg(0);
    setQty(1);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (loading) return <Loader />;
  if (notFound || !p) {
    return (
      <div className="container">
        <Empty icon="😕" title="Product not found"><Link to="/products" className="btn btn-primary">Browse products</Link></Empty>
      </div>
    );
  }

  const variants = p.variants || [];
  const colour = variants.find((v) => v._id === colourId) || null;
  const price = colour && colour.price != null ? colour.price : p.price;
  const mrp = Math.max(p.mrp || 0, price);
  const stock = colour ? colour.stock : p.stock;
  const off = discountPct(price, mrp);
  const chooseColour = (v) => {
    setColourId(v._id);
    setImg(0);
    setQty(1);
    const next = new URLSearchParams(params);
    next.set('color', v.name);
    setParams(next, { replace: true });
  };
  const wished = !!user && (user.wishlist || []).some((id) => String(id) === String(p._id));
  const requireLogin = () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/product/${slug}`)}`);
      return true;
    }
    return false;
  };

  const add = async (goToCart) => {
    if (requireLogin()) return;
    if (variants.length && !colour) return toast('Please select a colour', 'error');
    setBusy(true);
    try {
      await addToCart(p._id, qty, colour ? colour._id : null);
      if (goToCart) navigate('/cart');
      else toast('Added to cart');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await api(`/products/${p._id}/reviews`, { method: 'POST', body: { rating: Number(review.rating), comment: review.comment } });
      toast('Thanks for your review!');
      setReview({ rating: 5, comment: '' });
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const baseImages = colour && colour.images && colour.images.length ? colour.images : p.images;
  const images = baseImages && baseImages.length ? baseImages : [null];

  return (
    <div className="container">
      <div className="pdp panel">
        <div className="pdp-gallery">
          <div className="thumbs">
            {images.length > 1 &&
              images.map((src, i) => (
                <button type="button" key={src} className={i === img ? 'on' : ''} onClick={() => setImg(i)}>
                  <img src={mediaUrl(src)} alt="" />
                </button>
              ))}
          </div>
          <div className="pdp-main-img">
            <ProductImage product={{ ...p, images: images[img] ? [images[img]] : [] }} size="lg" tint={colour && colour.hex} />
            <button type="button" className={`wish big ${wished ? 'on' : ''}`} aria-label="Toggle wishlist"
              onClick={async () => {
                if (requireLogin()) return;
                const added = await toggleWishlist(p._id);
                toast(added ? 'Added to wishlist' : 'Removed from wishlist');
              }}
            >
              {wished ? '♥' : '♡'}
            </button>
          </div>
          <div className="pdp-actions">
            <button type="button" className="btn btn-cart" disabled={busy || stock === 0} onClick={() => add(false)}>🛒 Add to Cart</button>
            <button type="button" className="btn btn-buy" disabled={busy || stock === 0} onClick={() => add(true)}>⚡ Buy Now</button>
          </div>
        </div>

        <div className="pdp-info">
          <nav className="crumbs small muted">
            <Link to="/">Home</Link> › <Link to={`/category/${p.category.slug}`}>{p.category.name}</Link> › {p.brand}
          </nav>
          <h1 className="pdp-title">{p.name}</h1>
          {p.brand && <div className="muted">Brand: <b>{p.brand}</b></div>}
          <div className="sold-by">Sold by {p.vendor ? <Link to={`/shop/${p.vendor.slug}`}><b>{p.vendor.shopName}</b></Link> : <b>Malaysia Kart</b>} <span className="verified">✔ Verified</span></div>
          <div className="row gap"><Stars value={p.rating} count={p.numReviews} />{!p.numReviews && <span className="muted small">No ratings yet</span>}</div>
          <div className="pdp-price">
            <span className="price big">{rm(price)}</span>
            {off > 0 && <><span className="mrp">{rm(mrp)}</span><span className="off">{off}% off</span></>}
          </div>

          {variants.length > 0 && (
            <div className="colour-pick">
              <div className="muted">Colour: <b className="text">{colour ? colour.name : 'Select a colour'}</b></div>
              <div className="swatches">
                {variants.map((v) => (
                  <button
                    type="button"
                    key={v._id}
                    className={`swatch ${colour && colour._id === v._id ? 'on' : ''} ${v.stock === 0 ? 'oos-swatch' : ''}`}
                    onClick={() => chooseColour(v)}
                    title={`${v.name}${v.stock === 0 ? ' (out of stock)' : ''}`}
                    aria-label={`Colour ${v.name}${v.stock === 0 ? ', out of stock' : ''}`}
                    aria-pressed={colour && colour._id === v._id}
                  >
                    {v.images && v.images[0]
                      ? <img src={mediaUrl(v.images[0])} alt="" />
                      : <span className="swatch-dot" style={{ background: v.hex || '#ccc' }} />}
                    <span className="swatch-name">{v.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {settings && <div className="small muted">{price >= settings.freeShippingThreshold ? '🚚 Free delivery' : `🚚 Delivery from ${rm(settings.shippingFeeWest)} · Free above ${rm(settings.freeShippingThreshold)}`}</div>}

          <div className="stock-line">
            {stock === 0 ? <span className="oos">{colour ? `${colour.name} is out of stock` : 'Currently out of stock'}</span>
              : stock <= 5 ? <span className="hurry">Hurry, only {stock} left{colour ? ` in ${colour.name}` : ''}!</span>
              : <span className="instock">In stock</span>}
          </div>

          {stock > 0 && (
            <div className="row gap qty-row">
              <span className="muted">Quantity</span>
              <div className="qty">
                <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease">−</button>
                <span>{qty}</span>
                <button type="button" onClick={() => setQty(Math.min(stock, 50, qty + 1))} aria-label="Increase">+</button>
              </div>
            </div>
          )}

          {p.highlights && p.highlights.length > 0 && (
            <div className="spec">
              <h3>Highlights</h3>
              <ul>{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
            </div>
          )}
          <div className="spec">
            <h3>Description</h3>
            <p className="pre">{p.description}</p>
          </div>
          <div className="offers">
            <h3>Available offers</h3>
            <p>🏷️ Use <b>SELAMAT10</b> for 10% off (max RM 50) on orders above RM 50</p>
            <p>🏷️ Use <b>MERDEKA20</b> for RM 20 off on orders above RM 150</p>
          </div>
        </div>
      </div>

      <section className="panel reviews">
        <h2>Ratings &amp; Reviews</h2>
        {user && (
          <form className="review-form" onSubmit={submitReview}>
            <label>Your rating
              <select value={review.rating} onChange={(e) => setReview({ ...review, rating: e.target.value })}>
                {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} ★</option>)}
              </select>
            </label>
            <textarea placeholder="Share your experience (verified buyers only)" value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} maxLength={1000} />
            <button className="btn btn-primary btn-sm">Submit review</button>
          </form>
        )}
        {p.reviews.length === 0 ? (
          <p className="muted">No reviews yet. Buy it and be the first to review!</p>
        ) : (
          p.reviews.map((r) => (
            <div key={r._id} className="review">
              <div className="row gap"><span className={`rating-pill ${r.rating >= 3 ? '' : 'low'}`}>{r.rating} ★</span><b>{r.name}</b><span className="muted small">✔ Verified buyer · {fmtDate(r.createdAt)}</span></div>
              {r.comment && <p>{r.comment}</p>}
            </div>
          ))
        )}
      </section>

      {p.related && p.related.length > 0 && (
        <section className="panel">
          <div className="panel-head"><h2>Similar products</h2></div>
          <div className="hscroll">{p.related.map((r) => <ProductCard key={r._id} product={{ ...r, category: p.category }} />)}</div>
        </section>
      )}
    </div>
  );
}
