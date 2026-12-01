import { useState } from 'react';
import { useApp } from '../context/AppContext';

const BLANK = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', postcode: '', isDefault: false };

export default function AddressForm({ initial, onSubmit, onCancel, submitLabel = 'Save address' }) {
  const { settings } = useApp();
  const [f, setF] = useState({ ...BLANK, ...(initial || {}) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{5}$/.test(f.postcode)) return setError('Postcode must be 5 digits');
    setBusy(true);
    setError('');
    try {
      await onSubmit(f);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form grid2" onSubmit={submit}>
      <label>Full name<input required value={f.fullName} onChange={set('fullName')} /></label>
      <label>Phone number<input required value={f.phone} onChange={set('phone')} placeholder="012-3456789" /></label>
      <label className="span2">Address line 1<input required value={f.line1} onChange={set('line1')} placeholder="No, Jalan, Taman" /></label>
      <label className="span2">Address line 2 (optional)<input value={f.line2} onChange={set('line2')} /></label>
      <label>City<input required value={f.city} onChange={set('city')} /></label>
      <label>Postcode<input required value={f.postcode} onChange={set('postcode')} inputMode="numeric" maxLength={5} placeholder="50000" /></label>
      <label>State
        <select required value={f.state} onChange={set('state')}>
          <option value="">Select state</option>
          {((settings && settings.states) || []).map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label>Label
        <select value={f.label} onChange={set('label')}>
          <option>Home</option><option>Office</option><option>Other</option>
        </select>
      </label>
      <label className="check span2"><input type="checkbox" checked={f.isDefault} onChange={set('isDefault')} /> Make this my default address</label>
      {error && <p className="error span2">{error}</p>}
      <div className="span2 row gap">
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
