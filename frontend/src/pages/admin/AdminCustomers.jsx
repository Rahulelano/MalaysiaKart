import { useCallback, useEffect, useState } from 'react';
import { api, qs } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { rm, fmtDate } from '../../utils/format';
import { Badge, Loader, Pagination } from '../../components/ui';

export default function AdminCustomers() {
  const { toast } = useApp();
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    api(`/admin/users${qs({ q, page })}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [q, page, toast]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const toggle = async (u) => {
    try {
      await api(`/admin/users/${u._id}/status`, { method: 'PUT', body: { isActive: !u.isActive } });
      toast(u.isActive ? 'Customer blocked' : 'Customer unblocked');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-head"><h1 className="h2">Customers {data && <span className="muted small">({data.total})</span>}</h1></div>
      <div className="toolbar"><input placeholder="Search name, email or phone…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search customers" /></div>
      {!data ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Orders</th><th>Spent</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u._id}>
                  <td><b>{u.name}</b></td>
                  <td>{u.email}</td>
                  <td>{u.phone || '—'}</td>
                  <td>{fmtDate(u.createdAt)}</td>
                  <td>{u.orders}</td>
                  <td>{rm(u.spent)}</td>
                  <td>{u.isActive ? <Badge color="green">Active</Badge> : <Badge color="red">Blocked</Badge>}</td>
                  <td><button type="button" className={`btn btn-sm ${u.isActive ? 'btn-danger' : ''}`} onClick={() => toggle(u)}>{u.isActive ? 'Block' : 'Unblock'}</button></td>
                </tr>
              ))}
              {!data.users.length && <tr><td colSpan={8} className="muted center">No customers found</td></tr>}
            </tbody>
          </table>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </div>
      )}
    </div>
  );
}
