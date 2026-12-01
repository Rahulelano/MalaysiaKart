import { useCallback, useEffect, useState } from 'react';
import { api } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { rm, fmtDate } from '../../utils/format';
import { Badge, Loader, Modal } from '../../components/ui';

const BLANK = { code: '', description: '', type: 'percent', value: '', minOrder: 0, maxDiscount: 0, usageLimit: 0, expiresAt: '', isActive: true };

export default function AdminCoupons() {
  const { toast } = useApp();
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const [f, setF] = useState(BLANK);

  const load = useCallback(() => {
    api('/coupons').then(setList).catch((e) => toast(e.message, 'error'));
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const open = (c) => {
    setEditing(c || 'new');
    setF(c ? { ...BLANK, ...c, expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : '' } : BLANK);
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const body = {
      code: f.code, description: f.description, type: f.type, value: Number(f.value), minOrder: Number(f.minOrder) || 0,
      maxDiscount: Number(f.maxDiscount) || 0, usageLimit: Number(f.usageLimit) || 0, expiresAt: f.expiresAt || null, isActive: f.isActive,
    };
    try {
      if (editing === 'new') await api('/coupons', { method: 'POST', body });
      else await api(`/coupons/${editing._id}`, { method: 'PUT', body });
      toast('Coupon saved');
      setEditing(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const remove = async (c) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    try {
      await api(`/coupons/${c._id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-head">
        <h1 className="h2">Coupons</h1>
        <button type="button" className="btn btn-primary" onClick={() => open(null)}>+ New coupon</button>
      </div>
      {!list ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Used</th><th>Expires</th><th>Status</th><th /></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c._id}>
                  <td><b className="mono">{c.code}</b><div className="muted small">{c.description}</div></td>
                  <td>{c.type === 'percent' ? `${c.value}%` : rm(c.value)}{c.maxDiscount ? <div className="muted small">max {rm(c.maxDiscount)}</div> : null}</td>
                  <td>{rm(c.minOrder)}</td>
                  <td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                  <td>{c.expiresAt ? fmtDate(c.expiresAt) : 'Never'}</td>
                  <td>{c.isActive ? <Badge color="green">Active</Badge> : <Badge color="gray">Off</Badge>}</td>
                  <td className="nowrap">
                    <button type="button" className="btn btn-sm" onClick={() => open(c)}>Edit</button>{' '}
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(c)}>Delete</button>
                  </td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={7} className="muted center">No coupons</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <Modal title={editing === 'new' ? 'New coupon' : `Edit ${editing.code}`} onClose={() => setEditing(null)}>
          <form className="form grid2" onSubmit={save}>
            <label>Code<input required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></label>
            <label>Type
              <select value={f.type} onChange={set('type')}><option value="percent">Percentage</option><option value="flat">Flat RM</option></select>
            </label>
            <label>Value<input required type="number" min="0" step="0.01" value={f.value} onChange={set('value')} /></label>
            <label>Min order (RM)<input type="number" min="0" step="0.01" value={f.minOrder} onChange={set('minOrder')} /></label>
            <label>Max discount (RM, 0 = none)<input type="number" min="0" step="0.01" value={f.maxDiscount} onChange={set('maxDiscount')} /></label>
            <label>Usage limit (0 = unlimited)<input type="number" min="0" value={f.usageLimit} onChange={set('usageLimit')} /></label>
            <label>Expires on<input type="date" value={f.expiresAt} onChange={set('expiresAt')} /></label>
            <label className="check"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} /> Active</label>
            <label className="span2">Description<input value={f.description} onChange={set('description')} /></label>
            <div className="span2"><button className="btn btn-primary">Save coupon</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
