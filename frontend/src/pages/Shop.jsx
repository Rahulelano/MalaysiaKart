import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, qs } from '../utils/api';
import { fmtDate } from '../utils/format';
import ProductCard from '../components/ProductCard';
import { Empty, Loader, Pagination } from '../components/ui';

export default function Shop() {
  const { slug } = useParams();
  const [shop, setShop] = useState(undefined);
  const [data, setData] = useState(null);
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setShop(undefined);
    api(`/vendors/shop/${slug}`).then(setShop).catch(() => setShop(null));
  }, [slug]);
  useEffect(() => {
    api(`/products${qs({ shop: slug, sort, page, limit: 20 })}`).then(setData).catch(() => setData({ products: [], total: 0 }));
  }, [slug, sort, page]);

  if (shop === undefined) return <Loader />;
  if (shop === null) {
    return <div className="container"><div className="panel"><Empty icon="🏪" title="Shop not found"><Link to="/" className="btn btn-primary">Back to home</Link></Empty></div></div>;
  }
  return (
    <div className="container">
      <div className="panel shop-head">
        <div className="shop-logo">{shop.shopName.charAt(0)}</div>
        <div className="grow">
          <h1 className="h2">{shop.shopName} <span className="verified">✔ Verified seller</span></h1>
          <div className="muted small">{shop.address && shop.address.state ? `📍 ${shop.address.state} · ` : ''}Selling since {fmtDate(shop.createdAt)} · {shop.productCount} products</div>
          {shop.description && <p>{shop.description}</p>}
        </div>
      </div>
      <section className="panel">
        <div className="sortbar">
          <span className="muted">Sort by</span>
          {[['newest', 'Newest'], ['popular', 'Popularity'], ['price_asc', 'Price ↑'], ['price_desc', 'Price ↓']].map(([k, l]) => (
            <button type="button" key={k} className={sort === k ? 'active' : ''} onClick={() => { setSort(k); setPage(1); }}>{l}</button>
          ))}
        </div>
        {!data ? <Loader /> : data.products.length === 0 ? <Empty icon="📦" title="No products yet" /> : (
          <div className="grid">{data.products.map((p) => <ProductCard key={p._id} product={p} />)}</div>
        )}
        {data && <Pagination page={data.page} pages={data.pages} onChange={setPage} />}
      </section>
    </div>
  );
}
