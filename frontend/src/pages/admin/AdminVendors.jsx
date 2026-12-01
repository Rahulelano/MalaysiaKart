import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, qs } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { rm, fmtDate } from '../../utils/format';
import { Badge, Loader, Modal } from '../../components/ui';

const STATUS_COLOR = { pending: 'amber', approved: 'green', rejected: 'red', suspended: 'gray' };
const TABS = [['pending', 'Pending verification'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['suspended', 'Suspended'], ['', 'All']];

function VendorModal({ id, onClose, onChanged }) {
  const { toast } = useApp();
  const [v, setV] = useState(null);
  const [reason, setReason] = useState('');

  const load = useCallback(() => {
    api(`/admin/vendors/${id}`).then(setV).catch((e) => toast(e.message, 'error'));
  }, [id, toast]);
  useEffect(() => {
    load();
  }, [load]);

  const act = async (action, needsReason) => {
    if (needsReason && !reason.trim()) return toast('Please enter a reason', 'error');
    try {
      await api(`/admin/vendors/${id}/${action}`, { method: 'PUT', body: { reason } });
      toast(`Seller ${action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : action === 'suspend' ? 'suspended' : 'reactivated'}`);
      setReason('');
      load();
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  if (!v) return <Modal title="Seller" onClose={onClose}><Loader /></Modal>;
  const a = v.address || {};
  return (
    <Modal title={v.shopName} onClose={onClose} wide>
      <div className="row gap wrap"><Badge color={STATUS_COLOR[v.status]}>{v.status}</Badge><span className="muted small">Applied {fmtDate(v.createdAt, true)}</span>{v.reviewedAt && <span className="muted small">· Reviewed {fmtDate(v.reviewedAt, true)}</span>}</div>
      <div className="two-col mt">
        <div>
          <h4>Applicant</h4>
          <p>{v.user && v.user.name}<br />{v.user && v.user.email}<br />{v.user && v.user.phone}</p>
          <h4>Business</h4>
          <p>SSM / Reg. no: <b>{v.businessRegNo || '—'}</b><br />Phone: {v.phone}</p>
        </div>
        <div>
          <h4>Address</h4>
          <p>{a.line1 || '—'}<br />{[a.city, a.state, a.postcode].filter(Boolean).join(', ')}</p>
          <h4>Performance</h4>
          <p>{v.productCount} products · {v.unitsSold} units sold · {rm(v.revenue)} sales</p>
        </div>
      </div>
      {v.description && <><h4>About the shop</h4><p className="pre">{v.description}</p></>}
      {v.rejectionReason && <p className="note">Reason on record: {v.rejectionReason}</p>}

      <div className="verify-box">
        {['pending', 'rejected', 'approved'].includes(v.status) && (
          <input placeholder={v.status === 'approved' ? 'Reason for suspension' : 'Reason for rejection (shown to the seller)'} value={reason} onChange={(e) => setReason(e.target.value)} />
        )}
        <div className="row gap wrap">
          {['pending', 'rejected'].includes(v.status) && <button type="button" className="btn btn-primary" onClick={() => act('approve')}>✔ Approve seller</button>}
          {v.status === 'pending' && <button type="button" className="btn btn-danger" onClick={() => act('reject', true)}>✕ Reject</button>}
          {v.status === 'approved' && <button type="button" className="btn btn-danger" onClick={() => act('suspend', true)}>Suspend seller</button>}
          {v.status === 'suspended' && <button type="button" className="btn btn-primary" onClick={() => act('reactivate')}>Reactivate seller</button>}
          {v.status === 'approved' && <Link className="btn" to={`/shop/${v.slug}`} target="_blank">View shop ↗</Link>}
        </div>
        {v.status === 'approved' && <p className="muted small">Suspending hides all of this seller&apos;s products from the store and locks their seller dashboard.</p>}
      </div>
    </Modal>
  );
}

export default function AdminVendors() {
  const { toast } = useApp();
  const [status, setStatus] = useState('pending');
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(() => {
    api(`/admin/vendors${qs({ status, q })}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [status, q, toast]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div>
      <div className="page-head"><h1 className="h2">Sellers</h1></div>
      <div className="tabs">
        {TABS.map(([k, l]) => (
          <button type="button" key={k || 'all'} className={status === k ? 'active' : ''} onClick={() => setStatus(k)}>
            {l}{k && data && data.counts[k] ? ` (${data.counts[k]})` : ''}
          </button>
        ))}
      </div>
      <div className="toolbar"><input placeholder="Search shop name…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search sellers" /></div>
      {!data ? <Loader /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Shop</th><th>Owner</th><th>SSM / Reg.</th><th>State</th><th>Products</th><th>Applied</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.vendors.map((v) => (
                <tr key={v._id}>
                  <td><b>{v.shopName}</b><div className="muted small">{v.phone}</div></td>
                  <td>{v.user ? v.user.name : '—'}<div className="muted small">{v.user && v.user.email}</div></td>
                  <td>{v.businessRegNo || '—'}</td>
                  <td>{(v.address && v.address.state) || '—'}</td>
                  <td>{v.productCount}</td>
                  <td>{fmtDate(v.createdAt)}</td>
                  <td><Badge color={STATUS_COLOR[v.status]}>{v.status}</Badge></td>
                  <td><button type="button" className={`btn btn-sm ${v.status === 'pending' ? 'btn-primary' : ''}`} onClick={() => setOpenId(v._id)}>{v.status === 'pending' ? 'Review' : 'View'}</button></td>
                </tr>
              ))}
              {!data.vendors.length && <tr><td colSpan={8} className="muted center">No sellers here</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {openId && <VendorModal id={openId} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  );
}
