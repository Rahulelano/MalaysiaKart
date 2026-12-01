import { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { api, qs } from '../utils/api';
import ProductCard from '../components/ProductCard';
import { Loader, Empty, Pagination } from '../components/ui';

const SORTS = [
  ['newest', 'Newest First'],
  ['popular', 'Popularity'],
  ['price_asc', 'Price — Low to High'],
  ['price_desc', 'Price — High to Low'],
  ['rating', 'Customer Rating'],
];

export default function Products() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState({ products: [], total: 0, page: 1, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [priceDraft, setPriceDraft] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });

  const q = params.get('q') || '';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page') || 1);
  const selectedBrands = (params.get('brand') || '').split(',').filter(Boolean);
  const category = categories.find((c) => c.slug === slug);

  useEffect(() => {
    api('/categories').then(setCategories).catch(() => {});
  }, []);
  useEffect(() => {
    api(`/products/brands${qs({ category: slug })}`).then(setBrands).catch(() => setBrands([]));
  }, [slug]);
  useEffect(() => {
    setPriceDraft({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });
  }, [params]);

  useEffect(() => {
    setLoading(true);
    const query = {
      q,
      category: slug,
      sort,
      page,
      limit: 12,
      brand: params.get('brand'),
      minPrice: params.get('minPrice'),
      maxPrice: params.get('maxPrice'),
      rating: params.get('rating'),
      featured: params.get('featured'),
      inStock: params.get('inStock'),
    };
    api(`/products${qs(query)}`)
      .then(setData)
      .catch(() => setData({ products: [], total: 0, page: 1, pages: 0 }))
      .finally(() => setLoading(false));
  }, [slug, params, q, sort, page]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const toggleBrand = (b) => {
    const set = new Set(selectedBrands);
    if (set.has(b)) set.delete(b);
    else set.add(b);
    update({ brand: [...set].join(',') });
  };

  const title = category ? category.name : q ? `Results for “${q}”` : params.get('featured') ? 'Top Deals' : 'All Products';

  return (
    <div className="container listing">
      <aside className={`filters panel ${showFilters ? 'open' : ''}`}>
        <div className="filters-head">
          <h3>Filters</h3>
          <Link to={slug ? `/category/${slug}` : '/products'} className="small">Clear all</Link>
        </div>
        <div className="fgroup">
          <h4>Categories</h4>
          <Link to="/products" className={!slug ? 'active' : ''}>All</Link>
          {categories.map((c) => (
            <Link key={c._id} to={`/category/${c.slug}`} className={slug === c.slug ? 'active' : ''}>
              {c.icon} {c.name} <span className="muted small">({c.productCount})</span>
            </Link>
          ))}
        </div>
        <div className="fgroup">
          <h4>Price (RM)</h4>
          <form
            className="row gap-sm"
            onSubmit={(e) => {
              e.preventDefault();
              update({ minPrice: priceDraft.min, maxPrice: priceDraft.max });
            }}
          >
            <input aria-label="Min price" type="number" min="0" placeholder="Min" value={priceDraft.min} onChange={(e) => setPriceDraft({ ...priceDraft, min: e.target.value })} />
            <input aria-label="Max price" type="number" min="0" placeholder="Max" value={priceDraft.max} onChange={(e) => setPriceDraft({ ...priceDraft, max: e.target.value })} />
            <button className="btn btn-sm">Go</button>
          </form>
        </div>
        <div className="fgroup">
          <h4>Customer rating</h4>
          {[4, 3].map((r) => (
            <label key={r} className="check">
              <input type="radio" name="rating" checked={params.get('rating') === String(r)} onChange={() => update({ rating: String(r) })} /> {r}★ &amp; above
            </label>
          ))}
        </div>
        <div className="fgroup">
          <h4>Availability</h4>
          <label className="check">
            <input type="checkbox" checked={params.get('inStock') === 'true'} onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} /> Exclude out of stock
          </label>
        </div>
        {brands.length > 0 && (
          <div className="fgroup">
            <h4>Brand</h4>
            {brands.map((b) => (
              <label key={b} className="check">
                <input type="checkbox" checked={selectedBrands.includes(b)} onChange={() => toggleBrand(b)} /> {b}
              </label>
            ))}
          </div>
        )}
      </aside>

      <section className="results panel">
        <div className="results-head">
          <div>
            <h1 className="h2">{title}</h1>
            <span className="muted small">{data.total} products</span>
          </div>
          <button type="button" className="btn btn-sm show-sm" onClick={() => setShowFilters((s) => !s)}>⚙ Filters</button>
        </div>
        <div className="sortbar">
          <span className="muted">Sort by</span>
          {SORTS.map(([k, label]) => (
            <button type="button" key={k} className={sort === k ? 'active' : ''} onClick={() => update({ sort: k })}>{label}</button>
          ))}
        </div>
        {loading ? (
          <Loader />
        ) : data.products.length === 0 ? (
          <Empty icon="🔍" title="No products found">
            <p className="muted">Try a different search or remove some filters.</p>
          </Empty>
        ) : (
          <div className="grid">
            {data.products.map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        )}
        <Pagination page={data.page} pages={data.pages} onChange={(p) => update({ page: String(p) })} />
      </section>
    </div>
  );
}
