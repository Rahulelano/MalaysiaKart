import { useState } from 'react';
import { api } from '../utils/api';
import { useApp } from '../context/AppContext';
import AddressForm from '../components/AddressForm';

export function ProfileInfo() {
  const { user, setUser, toast } = useApp();
  const [info, setInfo] = useState({ name: user.name, phone: user.phone || '' });
  const save = async (e) => {
    e.preventDefault();
    try {
      setUser(await api('/auth/me', { method: 'PUT', body: info }));
      toast('Profile updated');
    } catch (err) {
      toast(err.message, 'error');
    }
  };
  return (
    <form className="form narrow-form" onSubmit={save}>
      <h2>Personal information</h2>
      <label>Name<input required value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></label>
      <label>Email address<input value={user.email} disabled /></label>
      <label>Mobile number<input value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} placeholder="012-3456789" /></label>
      <button className="btn btn-primary">Save</button>
    </form>
  );
}

export function AddressBook() {
  const { user, setUser, toast } = useApp();
  const [editing, setEditing] = useState(null); // address id | 'new'
  const save = async (f) => {
    const list =
      editing === 'new'
        ? await api('/users/addresses', { method: 'POST', body: f })
        : await api(`/users/addresses/${editing}`, { method: 'PUT', body: f });
    setUser({ ...user, addresses: list });
    setEditing(null);
    toast('Address saved');
  };
  const remove = async (id) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Delete this address?')) return;
    const list = await api(`/users/addresses/${id}`, { method: 'DELETE' });
    setUser({ ...user, addresses: list });
    toast('Address removed');
  };
  return (
    <div>
      <h2>Manage addresses</h2>
      {editing === 'new' ? (
        <div className="addr-new"><AddressForm onSubmit={save} onCancel={() => setEditing(null)} /></div>
      ) : (
        <button type="button" className="btn" onClick={() => setEditing('new')}>+ Add a new address</button>
      )}
      {user.addresses.length === 0 && editing !== 'new' && <p className="muted">No saved addresses yet.</p>}
      {user.addresses.map((a) =>
        editing === a._id ? (
          <div className="addr-new" key={a._id}><AddressForm initial={a} onSubmit={save} onCancel={() => setEditing(null)} /></div>
        ) : (
          <div key={a._id} className="addr-card">
            <div><span className="tag">{a.label}</span>{a.isDefault && <span className="tag tag-blue">Default</span>}</div>
            <b>{a.fullName}</b> · {a.phone}
            <div>{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} - {a.postcode}</div>
            <div className="row gap">
              <button type="button" className="link-btn" onClick={() => setEditing(a._id)}>Edit</button>
              <button type="button" className="link-btn red" onClick={() => remove(a._id)}>Delete</button>
            </div>
          </div>
        )
      )}
    </div>
  );
}

export function ChangePassword() {
  const { toast } = useApp();
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const save = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast('New passwords do not match', 'error');
    try {
      await api('/auth/password', { method: 'PUT', body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword } });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast('Password changed');
    } catch (err) {
      toast(err.message, 'error');
    }
  };
  return (
    <form className="form narrow-form" onSubmit={save}>
      <h2>Change password</h2>
      <label>Current password<input type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} autoComplete="current-password" /></label>
      <label>New password<input type="password" required minLength={6} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} autoComplete="new-password" /></label>
      <label>Confirm new password<input type="password" required minLength={6} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" /></label>
      <button className="btn btn-primary">Update password</button>
    </form>
  );
}
