import { useCallback, useEffect, useState } from 'react';
import { api } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { Badge, Loader, Modal, Empty } from '../../components/ui';
import ImageUploader from '../../components/ImageUploader';
import { HeroSlide } from '../Home';

const BLANK = { title: '', subtitle: '', image: '', mobileImage: '', link: '/products', buttonText: 'Shop now', theme: 'blue', showText: true, isActive: true };
const THEMES = [['blue', 'Navy blue'], ['yellow', 'Gold'], ['red', 'Red'], ['green', 'Green'], ['dark', 'Dark']];

function BannerForm({ initial, onClose, onSaved }) {
  const { toast } = useApp();
  const [f, setF] = useState({ ...BLANK, ...(initial || {}) });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const body = { title: f.title, subtitle: f.subtitle, image: f.image, mobileImage: f.mobileImage, link: f.link, buttonText: f.buttonText, theme: f.theme, showText: f.showText, isActive: f.isActive };
    try {
      if (initial) await api(`/banners/${initial._id}`, { method: 'PUT', body });
      else await api('/banners', { method: 'POST', body });
      toast('Banner saved');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={initial ? 'Edit banner' : 'Add banner'} onClose={onClose} wide>
      <div className="banner-preview carousel"><HeroSlide b={f} active /></div>
      <p className="muted small center">Live preview</p>
      <form className="form grid2" onSubmit={save}>
        <div>
          <div className="field-label">Desktop image <span className="muted">(recommended 1600 × 400)</span></div>
          <ImageUploader max={1} compact images={f.image ? [f.image] : []} onChange={(imgs) => setF((x) => ({ ...x, image: imgs[0] || '' }))} onError={(m) => toast(m, 'error')} />
        </div>
        <div>
          <div className="field-label">Mobile image <span className="muted">(optional, 800 × 500)</span></div>
          <ImageUploader max={1} compact images={f.mobileImage ? [f.mobileImage] : []} onChange={(imgs) => setF((x) => ({ ...x, mobileImage: imgs[0] || '' }))} onError={(m) => toast(m, 'error')} />
        </div>
        <label className="check span2"><input type="checkbox" checked={f.showText} onChange={set('showText')} /> Show title &amp; button on top of the image (turn off if your image already has text)</label>
        <label>Title<input value={f.title} onChange={set('title')} maxLength={80} placeholder="e.g. 11.11 Mega Sale" /></label>
        <label>Subtitle<input value={f.subtitle} onChange={set('subtitle')} maxLength={160} /></label>
        <label>Link when clicked<input value={f.link} onChange={set('link')} placeholder="/category/fashion" /></label>
        <label>Button text<input value={f.buttonText} onChange={set('buttonText')} maxLength={30} /></label>
        <label>Background colour (used when there is no image)
          <select value={f.theme} onChange={set('theme')}>{THEMES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="check"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} /> Show on home page</label>
        <div className="span2 row gap">
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save banner'}</button>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminBanners() {
  const { toast } = useApp();
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => {
    api('/banners/all').then(setList).catch((e) => toast(e.message, 'error'));
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const move = async (i, d) => {
    const a = list[i];
    const b = list[i + d];
    if (!b) return;
    try {
      await Promise.all([
        api(`/banners/${a._id}`, { method: 'PUT', body: { sortOrder: i + d } }),
        api(`/banners/${b._id}`, { method: 'PUT', body: { sortOrder: i } }),
        // normalise everyone else so orders stay unique
        ...list.filter((x, k) => k !== i && k !== i + d && x.sortOrder !== k).map((x) => api(`/banners/${x._id}`, { method: 'PUT', body: { sortOrder: list.indexOf(x) } })),
      ]);
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  const toggle = async (b) => {
    try {
      await api(`/banners/${b._id}`, { method: 'PUT', body: { isActive: !b.isActive } });
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  const remove = async (b) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Delete this banner? Its images will be deleted too.')) return;
    try {
      await api(`/banners/${b._id}`, { method: 'DELETE' });
      toast('Banner deleted');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-head">
        <h1 className="h2">Hero Banners</h1>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>+ Add banner</button>
      </div>
      <p className="muted small">These slides rotate at the top of the home page. Upload an image for each (1600 × 400 works best), set where it links, and reorder with ▲ ▼.</p>
      {!list ? <Loader /> : list.length === 0 ? (
        <div className="card"><Empty icon="🖼️" title="No banners yet"><button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>+ Add banner</button></Empty></div>
      ) : (
        <div className="banner-list">
          {list.map((b, i) => (
            <div key={b._id} className={`card banner-row ${b.isActive ? '' : 'inactive'}`}>
              <div className="banner-thumb carousel"><HeroSlide b={b} active /></div>
              <div className="banner-meta">
                <b>{b.title || '(image only)'}</b>
                <div className="muted small">→ {b.link}</div>
                <div className="row gap-sm wrap">
                  {b.isActive ? <Badge color="green">Live</Badge> : <Badge color="gray">Hidden</Badge>}
                  {b.image ? <Badge color="blue">Image</Badge> : <Badge color="amber">No image yet</Badge>}
                </div>
              </div>
              <div className="banner-actions">
                <button type="button" className="btn btn-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">▲</button>
                <button type="button" className="btn btn-sm" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move down">▼</button>
                <button type="button" className="btn btn-sm" onClick={() => toggle(b)}>{b.isActive ? 'Hide' : 'Show'}</button>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setEditing(b)}>Edit</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(b)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <BannerForm initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}
