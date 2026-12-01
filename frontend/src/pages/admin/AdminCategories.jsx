import { useCallback, useEffect, useState } from 'react';
import { api } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { Loader, Modal, Badge } from '../../components/ui';

export default function AdminCategories() {
  const { toast } = useApp();
  const [cats, setCats] = useState(null);
  const [editing, setEditing] = useState(null);
  const [f, setF] = useState({ name: '', icon: '🛍️', description: '', isActive: true });

  const load = useCallback(() => {
    api('/categories?all=true').then(setCats).catch((e) => toast(e.message, 'error'));
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const open = (c) => {
    setEditing(c || 'new');
    setF(c ? { name: c.name, icon: c.icon, description: c.description || '', isActive: c.isActive } : { name: '', icon: '🛍️', description: '', isActive: true });
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing === 'new') await api('/categories', { method: 'POST', body: f });
      else await api(`/categories/${editing._id}`, { method: 'PUT', body: f });
      toast('Category saved');
      setEditing(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const remove = async (c) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    try {
      await api(`/categories/${c._id}`, { method: 'DELETE' });
      toast('Category deleted');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-head">
        <h1 className="h2">Categories</h1>
        <button type="button" className="btn btn-primary" onClick={() => open(null)}>+ Add category</button>
      </div>
      {!cats ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Icon</th><th>Name</th><th>Slug</th><th>Products</th><th>Status</th><th /></tr></thead>
            <tbody>
              {cats.map((c) => (
                <tr key={c._id}>
                  <td className="big-icon">{c.icon}</td>
                  <td><b>{c.name}</b><div className="muted small">{c.description}</div></td>
                  <td className="muted">{c.slug}</td>
                  <td>{c.productCount}</td>
                  <td>{c.isActive ? <Badge color="green">Active</Badge> : <Badge color="gray">Hidden</Badge>}</td>
                  <td className="nowrap">
                    <button type="button" className="btn btn-sm" onClick={() => open(c)}>Edit</button>{' '}
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(c)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <Modal title={editing === 'new' ? 'Add category' : 'Edit category'} onClose={() => setEditing(null)}>
          <form className="form" onSubmit={save}>
            <label>Name<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
            <label>Icon (emoji)<input value={f.icon} onChange={(e) => setF({ ...f, icon: e.target.value })} maxLength={8} /></label>
            <label>Description<input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
            <label className="check"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} /> Visible in store</label>
            <button className="btn btn-primary">Save</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
