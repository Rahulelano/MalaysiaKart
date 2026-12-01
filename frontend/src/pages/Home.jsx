import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, mediaUrl } from '../utils/api';
import ProductCard from '../components/ProductCard';
import { Loader } from '../components/ui';

// Used only if no banners exist in the database yet
const FALLBACK = [
  { _id: 'f1', title: 'Mega Year-End Sale', subtitle: 'Up to 40% off electronics & gadgets', link: '/category/mobiles-electronics', theme: 'blue', buttonText: 'Shop now', showText: true },
  { _id: 'f2', title: 'Rasa Malaysia', subtitle: 'Local favourites delivered to your door', link: '/category/groceries', theme: 'yellow', buttonText: 'Shop now', showText: true },
];

export function HeroSlide({ b, active }) {
  const external = /^https?:/i.test(b.link || '');
  const inner = (
    <>
      {b.image && (
        <picture className="slide-img">
          {b.mobileImage && <source media="(max-width: 640px)" srcSet={mediaUrl(b.mobileImage)} />}
          <img src={mediaUrl(b.image)} alt={b.title || 'Promotion'} loading="eager" />
        </picture>
      )}
      {b.showText !== false && (b.title || b.subtitle) && (
        <div className="slide-text">
          {b.title && <h2>{b.title}</h2>}
          {b.subtitle && <p>{b.subtitle}</p>}
          {b.buttonText && <span className="btn btn-light">{b.buttonText} →</span>}
        </div>
      )}
    </>
  );
  const cls = `slide slide-${b.theme || 'blue'} ${b.image ? 'has-img' : ''} ${active ? 'active' : ''}`;
  return external
    ? <a href={b.link} className={cls} aria-hidden={!active} tabIndex={active ? 0 : -1} rel="noreferrer">{inner}</a>
    : <Link to={b.link || '/products'} className={cls} aria-hidden={!active} tabIndex={active ? 0 : -1}>{inner}</Link>;
}

function Section({ title, link, products }) {
  if (!products.length) return null;
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        {link && <Link to={link} className="btn btn-primary btn-sm">View all</Link>}
      </div>
      <div className="hscroll">
        {products.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
    </section>
  );
}

export default function Home() {
  const [cats, setCats] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [popular, setPopular] = useState([]);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const [banners, setBanners] = useState(null);
  const slides = banners && banners.length ? banners : FALLBACK;

  useEffect(() => {
    api('/banners').then(setBanners).catch(() => setBanners([]));
    Promise.all([
      api('/categories'),
      api('/products?featured=true&limit=12'),
      api('/products?sort=newest&limit=12'),
      api('/products?sort=price_asc&limit=12&inStock=true'),
    ])
      .then(([c, f, l, p]) => {
        setCats(c);
        setFeatured(f.products);
        setLatest(l.products);
        setPopular(p.products);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const t = setInterval(() => setSlide((s) => (s + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length]);

  return (
    <div className="container">
      <div className="cat-strip panel">
        {cats.map((c) => (
          <Link key={c._id} to={`/category/${c.slug}`} className="cat-tile">
            <span className="cat-icon">{c.icon}</span>
            <span>{c.name}</span>
          </Link>
        ))}
      </div>

      <div className="carousel">
        {banners === null ? <div className="slide slide-blue active" /> : slides.map((b, i) => <HeroSlide key={b._id} b={b} active={i === slide % slides.length} />)}
        {slides.length > 1 && (
          <>
            <button type="button" className="car-nav prev" onClick={() => setSlide((s) => (s - 1 + slides.length) % slides.length)} aria-label="Previous slide">‹</button>
            <button type="button" className="car-nav next" onClick={() => setSlide((s) => (s + 1) % slides.length)} aria-label="Next slide">›</button>
            <div className="dots">
              {slides.map((b, i) => (
                <button type="button" key={b._id} className={i === slide % slides.length ? 'on' : ''} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="usp">
        <div>🚚 <b>Free shipping</b> over RM 100</div>
        <div>💳 <b>FPX, Cards, eWallet</b> &amp; COD</div>
        <div>↩️ <b>7-day</b> easy returns</div>
        <div>🔒 <b>100% secure</b> checkout</div>
      </div>

      {loading ? (
        <Loader />
      ) : (
        <>
          <Section title="Top Deals" link="/products?featured=true" products={featured} />
          <Section title="New Arrivals" link="/products?sort=newest" products={latest} />
          <Section title="Budget Buys" link="/products?sort=price_asc" products={popular} />
        </>
      )}
    </div>
  );
}
