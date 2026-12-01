import { useState } from 'react';
import { api } from '../utils/api';
import { useApp } from '../context/AppContext';
import { Modal } from './ui';
import ImageUploader from './ImageUploader';

const BLANK = { name: '', brand: '', category: '', price: '', mrp: '', stock: '', images: [], highlights: '', description: '', featured: false, isActive: true, variants: [] };
const QUICK_COLOURS = [
  ['Black', '#1f2430'], ['White', '#f5f5f5'], ['Red', '#d32f2f'], ['Blue', '#1565c0'], ['Green', '#2e7d32'],
  ['Yellow', '#f9a825'], ['Pink', '#ec407a'], ['Purple', '#6a1b9a'], ['Grey', '#9e9e9e'], ['Brown', '#6d4c41'],
];
const newColour = (name = '', hex = '#1565c0') => ({ key: Math.random().toString(36).slice(2), name, hex, stock: '', price: '', images: [] });

// Colour options: each with its own photos, stock and optional price
function ColourEditor({ variants, onChange, onError }) {
  const update = (i, patch) => onChange(variants.map((v, k) => (k === i ? { ...v, ...patch } : v)));
  const remove = (i) => onChange(variants.filter((_, k) => k !== i));
  const used = new Set(variants.map((v) => v.name.toLowerCase()));
  return (
    <div className="colours">
      {variants.map((v, i) => (
        <div key={v._id || v.key} className="colour-row">
          <div className="colour-fields">
            <label className="colour-swatch-input" title="Pick colour" style={{ flex: '0 0 44px' }}>
              <input type="color" value={v.hex || '#cccccc'} onChange={(e) => update(i, { hex: e.target.value })} aria-label={`Colour code for ${v.name || 'colour'}`} />
            </label>
            <label>Colour name<input required value={v.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="e.g. Merah" /></label>
            <label>Stock<input required type="number" min="0" step="1" value={v.stock} onChange={(e) => update(i, { stock: e.target.value })} /></label>
            <label>Price (RM)<input type="number" min="0" step="0.01" value={v.price ?? ''} onChange={(e) => update(i, { price: e.target.value })} placeholder="Same as product" /></label>
            <button type="button" className="icon-btn red" onClick={() => remove(i)} aria-label={`Remove colour ${v.name}`}>🗑</button>
          </div>
          <div className="colour-images">
            <span className="muted small">Photos for {v.name || 'this colour'}:</span>
            <ImageUploader compact images={v.images || []} onChange={(images) => update(i, { images })} onError={onError} />
          </div>
        </div>
      ))}
      <div className="row gap-sm wrap">
        <button type="button" className="btn btn-sm" onClick={() => onChange([...variants, newColour()])}>+ Add colour</button>
        <span className="muted small">Quick add:</span>
        {QUICK_COLOURS.filter(([n]) => !used.has(n.toLowerCase())).slice(0, 8).map(([n, h]) => (
          <button type="button" key={n} className="quick-colour" onClick={() => onChange([...variants, newColour(n, h)])} title={n}>
            <span style={{ background: h }} />{n}
          </button>
        ))}
      </div>
    </div>
  );
}

// Shared add/edit product form. `base` is '/products' (admin) or '/vendor/products' (seller).
export default function ProductForm({ initial, categories, onSaved, onClose, base = '/products', adminFields = true }) {
  const { toast } = useApp();
  const [f, setF] = useState(() =>
    initial
      ? {
          ...BLANK,
          ...initial,
          category: initial.category && (initial.category._id || initial.category),
          images: initial.images || [],
          highlights: (initial.highlights || []).join('\n'),
          variants: (initial.variants || []).map((v) => ({ ...v, price: v.price ?? '' })),
        }
      : { ...BLANK, category: categories[0] ? categories[0]._id : '' }
  );
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const hasColours = f.variants.length > 0;
  const colourStock = f.variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = {
      name: f.name, brand: f.brand, category: f.category, description: f.description,
      price: Number(f.price), mrp: f.mrp === '' || f.mrp == null ? undefined : Number(f.mrp),
      stock: hasColours ? colourStock : Number(f.stock),
      images: f.images, highlights: f.highlights, isActive: f.isActive,
      variants: f.variants.map((v) => ({
        ...(v._id ? { _id: v._id } : {}),
        name: v.name, hex: v.hex, stock: Number(v.stock), images: v.images || [],
        price: v.price === '' || v.price == null ? undefined : Number(v.price),
      })),
      ...(adminFields ? { featured: f.featured } : {}),
    };
    try {
      if (initial) await api(`${base}/${initial._id}`, { method: 'PUT', body });
      else await api(base, { method: 'POST', body });
      toast(initial ? 'Product updated' : 'Product created');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={initial ? 'Edit product' : 'Add product'} onClose={onClose} wide>
      <form className="form grid2" onSubmit={submit}>
        <div className="span2">
          <div className="field-label">Product photos {hasColours && <span className="muted">(shown when a colour has no photos of its own)</span>}</div>
          <ImageUploader images={f.images} onChange={(images) => setF((x) => ({ ...x, images }))} onError={(m) => toast(m, 'error')} />
        </div>
        <label className="span2">Product name<input required value={f.name} onChange={set('name')} /></label>
        <label>Brand<input value={f.brand} onChange={set('brand')} /></label>
        <label>Category
          <select required value={f.category} onChange={set('category')}>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </label>
        <label>Selling price (RM)<input required type="number" step="0.01" min="0" value={f.price} onChange={set('price')} /></label>
        <label>MRP / original price (RM)<input type="number" step="0.01" min="0" value={f.mrp ?? ''} onChange={set('mrp')} /></label>
        <label>Stock quantity
          {hasColours
            ? <input value={`${colourStock} (total of colours)`} disabled />
            : <input required type="number" min="0" step="1" value={f.stock} onChange={set('stock')} />}
        </label>
        <div className="row gap checks">
          {adminFields && <label className="check"><input type="checkbox" checked={f.featured} onChange={set('featured')} /> Featured (Top Deals)</label>}
          <label className="check"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} /> Visible in store</label>
        </div>

        <div className="span2 colour-box">
          <div className="field-label">🎨 Colours <span className="muted">— optional. Each colour has its own stock, photos and price.</span></div>
          <ColourEditor variants={f.variants} onChange={(variants) => setF((x) => ({ ...x, variants }))} onError={(m) => toast(m, 'error')} />
        </div>

        <label className="span2">Highlights (one per line)<textarea rows={3} value={f.highlights} onChange={set('highlights')} /></label>
        <label className="span2">Description<textarea rows={4} value={f.description} onChange={set('description')} /></label>
        <div className="span2 row gap">
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}
