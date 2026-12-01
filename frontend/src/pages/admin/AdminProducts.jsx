import { useCallback, useEffect, useState } from 'react';
import { api, qs } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { rm } from '../../utils/format';
import { Loader, Pagination, ProductImage, Badge } from '../../components/ui';
import ProductForm from '../../components/ProductForm';

export default function AdminProducts() {
  const { toast } = useApp();
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [vendor, setVendor] = useState('');
  const [lowStock, setLowStock] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // product | 'new'

  const load = useCallback(() => {
    api(`/products${qs({ all: 'true', q, category, vendor, page, limit: 15, lowStock: lowStock ? 'true' : '' })}`)
      .then(setData)
      .catch((e) => toast(e.message, 'error'));
  }, [q, category, vendor, page, lowStock, toast]);

  useEffect(() => {
    api('/categories?all=true').then(setCategories).catch(() => {});
    api('/admin/vendors?status=approved').then((d) => setVendors(d.vendors)).catch(() => {});
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const openEdit = async (p) => {
    try {
      setEditing(await api(`/products/${p._id}`));
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const remove = async (p) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await api(`/products/${p._id}`, { method: 'DELETE' });
      toast('Product deleted');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const quickToggle = async (p) => {
    try {
      await api(`/products/${p._id}`, { method: 'PUT', body: { isActive: !p.isActive } });
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const reset = (fn) => (e) => { fn(e.target.type === 'checkbox' ? e.target.checked : e.target.value); setPage(1); };

  return (
    <div>
      <div className="page-head">
        <h1 className="h2">Products {data && <span className="muted small">({data.total})</span>}</h1>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')} disabled={!categories.length}>+ Add product</button>
      </div>
      <div className="toolbar">
        <input placeholder="Search products…" value={q} onChange={reset(setQ)} aria-label="Search products" />
        <select value={category} onChange={reset(setCategory)} aria-label="Filter category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select value={vendor} onChange={reset(setVendor)} aria-label="Filter seller">
          <option value="">All sellers</option>
          <option value="house">Malaysia Kart (own stock)</option>
          {vendors.map((v) => <option key={v._id} value={v._id}>{v.shopName}</option>)}
        </select>
        <label className="check"><input type="checkbox" checked={lowStock} onChange={reset(setLowStock)} /> Low stock (≤5)</label>
      </div>
      {!data ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th /><th>Product</th><th>Seller</th><th>Category</th><th>Price</th><th>Stock</th><th>Sold</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.products.map((p) => (
                <tr key={p._id}>
                  <td className="thumb-cell"><ProductImage product={p} size="sm" /></td>
                  <td><b>{p.name}</b><div className="muted small">{p.brand}{p.featured ? ' · ⭐ Featured' : ''} · {p.images.length} img</div></td>
                  <td>{p.vendor ? <>{p.vendor.shopName}{p.vendor.status !== 'approved' && <div><Badge color="red">{p.vendor.status}</Badge></div>}</> : <span className="muted">Malaysia Kart</span>}</td>
                  <td>{p.category ? p.category.name : '—'}</td>
                  <td>{rm(p.price)}{p.mrp > p.price && <div className="muted small strike">{rm(p.mrp)}</div>}</td>
                  <td className={p.stock === 0 ? 'red' : p.stock <= 5 ? 'amber' : ''}><b>{p.stock}</b></td>
                  <td>{p.sold}</td>
                  <td><button type="button" className="link-btn" onClick={() => quickToggle(p)} title="Toggle visibility">{p.isActive ? <Badge color="green">Active</Badge> : <Badge color="gray">Hidden</Badge>}</button></td>
                  <td className="nowrap">
                    <button type="button" className="btn btn-sm" onClick={() => openEdit(p)}>Edit</button>{' '}
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(p)}>Delete</button>
                  </td>
                </tr>
              ))}
              {!data.products.length && <tr><td colSpan={9} className="muted center">No products found</td></tr>}
            </tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </div>
      )}
      {editing && (
        <ProductForm
          initial={editing === 'new' ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}
