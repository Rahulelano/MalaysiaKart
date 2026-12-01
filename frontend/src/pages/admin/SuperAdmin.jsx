import { useCallback, useEffect, useState } from 'react';
import { api, qs } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { fmtDate } from '../../utils/format';
import { Badge, Loader, Modal, Pagination } from '../../components/ui';

const ROLE_COLOR = { superadmin: 'red', admin: 'blue', customer: 'gray' };
const RoleBadge = ({ role }) => <Badge color={ROLE_COLOR[role]}>{role}</Badge>;

function useUserActions(reload) {
  const { toast, user: me } = useApp();
  const setRole = async (u, role) => {
    try {
      await api(`/superadmin/users/${u._id}/role`, { method: 'PUT', body: { role } });
      toast(`${u.name} is now ${role}`);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  const setActive = async (u) => {
    try {
      await api(`/superadmin/users/${u._id}/status`, { method: 'PUT', body: { isActive: !u.isActive } });
      toast(u.isActive ? 'Account blocked' : 'Account unblocked');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  const remove = async (u) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Permanently delete ${u.email}? This cannot be undone.`)) return;
    try {
      await api(`/superadmin/users/${u._id}`, { method: 'DELETE' });
      toast('User deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  return { setRole, setActive, remove, me };
}

function UserRow({ u, actions }) {
  const self = u._id === actions.me._id;
  return (
    <tr>
      <td><b>{u.name}</b>{self && <span className="muted small"> (you)</span>}</td>
      <td>{u.email}</td>
      <td>
        {self ? <RoleBadge role={u.role} /> : (
          <select value={u.role} onChange={(e) => actions.setRole(u, e.target.value)} aria-label={`Role for ${u.name}`}>
            <option value="customer">customer</option>
            <option value="admin">admin</option>
            <option value="superadmin">superadmin</option>
          </select>
        )}
      </td>
      <td>{u.lastLoginAt ? fmtDate(u.lastLoginAt, true) : '—'}</td>
      <td>{u.isActive ? <Badge color="green">Active</Badge> : <Badge color="red">Blocked</Badge>}</td>
      <td className="nowrap">
        {!self && (
          <>
            <button type="button" className={`btn btn-sm ${u.isActive ? 'btn-danger' : ''}`} onClick={() => actions.setActive(u)}>{u.isActive ? 'Block' : 'Unblock'}</button>{' '}
            <button type="button" className="btn btn-sm" onClick={() => actions.remove(u)}>Delete</button>
          </>
        )}
      </td>
    </tr>
  );
}

export function SuperStaff() {
  const { toast } = useApp();
  const [list, setList] = useState(null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'admin' });
  const load = useCallback(() => {
    api('/superadmin/admins').then(setList).catch((e) => toast(e.message, 'error'));
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);
  const actions = useUserActions(load);

  const create = async (e) => {
    e.preventDefault();
    try {
      await api('/superadmin/admins', { method: 'POST', body: f });
      toast('Staff account ready');
      setAdding(false);
      setF({ name: '', email: '', password: '', role: 'admin' });
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-head">
        <h1 className="h2">Admins &amp; Staff</h1>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>+ Add admin</button>
      </div>
      <p className="muted small">Admins manage products, orders, customers and coupons. Super admins additionally manage staff, roles, store settings and see the activity log.</p>
      {!list ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last login</th><th>Status</th><th /></tr></thead>
            <tbody>{list.map((u) => <UserRow key={u._id} u={u} actions={actions} />)}</tbody>
          </table>
        </div>
      )}
      {adding && (
        <Modal title="Add admin" onClose={() => setAdding(false)}>
          <form className="form" onSubmit={create}>
            <p className="muted small">If the email already has an account, it will be promoted (name/password not needed).</p>
            <label>Email<input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
            <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
            <label>Password (min 6)<input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
            <label>Role
              <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="admin">Admin</option><option value="superadmin">Super admin</option></select>
            </label>
            <button className="btn btn-primary">Save</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function SuperUsers() {
  const { toast } = useApp();
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const load = useCallback(() => {
    api(`/superadmin/users${qs({ q, role, page })}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [q, role, page, toast]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  const actions = useUserActions(load);

  return (
    <div>
      <div className="page-head"><h1 className="h2">All Users &amp; Roles {data && <span className="muted small">({data.total})</span>}</h1></div>
      <div className="toolbar">
        <input placeholder="Search name or email…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search users" />
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Filter role">
          <option value="">All roles</option><option value="customer">Customers</option><option value="admin">Admins</option><option value="superadmin">Super admins</option>
        </select>
      </div>
      {!data ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last login</th><th>Status</th><th /></tr></thead>
            <tbody>{data.users.map((u) => <UserRow key={u._id} u={u} actions={actions} />)}</tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </div>
      )}
    </div>
  );
}

export function SuperSettings() {
  const { toast, setSettings } = useApp();
  const [f, setF] = useState(null);
  useEffect(() => {
    api('/superadmin/settings').then(setF).catch((e) => toast(e.message, 'error'));
  }, [toast]);
  if (!f) return <Loader />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      const body = {
        ...f,
        taxRate: Number(f.taxRate), freeShippingThreshold: Number(f.freeShippingThreshold),
        shippingFeeWest: Number(f.shippingFeeWest), shippingFeeEast: Number(f.shippingFeeEast),
      };
      setF(await api('/superadmin/settings', { method: 'PUT', body }));
      setSettings(await api('/settings'));
      toast('Settings saved');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <h1 className="h2">Store Settings</h1>
      <form className="card form grid2" onSubmit={save}>
        <label>Store name<input value={f.siteName} onChange={set('siteName')} /></label>
        <label>Support email<input type="email" value={f.supportEmail} onChange={set('supportEmail')} /></label>
        <label>Support phone<input value={f.supportPhone} onChange={set('supportPhone')} /></label>
        <label>SST / tax rate (%)<input type="number" min="0" max="100" step="0.01" value={f.taxRate} onChange={set('taxRate')} /></label>
        <label>Free shipping above (RM)<input type="number" min="0" step="0.01" value={f.freeShippingThreshold} onChange={set('freeShippingThreshold')} /></label>
        <label>Shipping fee — Peninsular (RM)<input type="number" min="0" step="0.01" value={f.shippingFeeWest} onChange={set('shippingFeeWest')} /></label>
        <label>Shipping fee — Sabah/Sarawak/Labuan (RM)<input type="number" min="0" step="0.01" value={f.shippingFeeEast} onChange={set('shippingFeeEast')} /></label>
        <label className="check"><input type="checkbox" checked={f.codEnabled} onChange={set('codEnabled')} /> Enable Cash on Delivery</label>
        <label className="span2">Announcement bar text<input value={f.announcement} onChange={set('announcement')} /></label>
        <div className="span2"><button className="btn btn-primary">Save settings</button></div>
      </form>
    </div>
  );
}

export function SuperActivity() {
  const { toast } = useApp();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  useEffect(() => {
    api(`/superadmin/activity?page=${page}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [page, toast]);
  if (!data) return <Loader />;
  return (
    <div>
      <h1 className="h2">Activity Log</h1>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th></tr></thead>
          <tbody>
            {data.logs.map((l) => (
              <tr key={l._id}>
                <td className="nowrap">{fmtDate(l.createdAt, true)}</td>
                <td>{l.actorName} <RoleBadge role={l.actorRole} /></td>
                <td className="mono">{l.action}</td>
                <td>{l.target}{l.meta && l.meta.status ? ` → ${l.meta.status}` : ''}{l.meta && l.meta.to ? ` → ${l.meta.to}` : ''}</td>
              </tr>
            ))}
            {!data.logs.length && <tr><td colSpan={4} className="muted center">No activity yet</td></tr>}
          </tbody>
        </table>
        <Pagination page={data.page} pages={data.pages} onChange={setPage} />
      </div>
    </div>
  );
}
