import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api, qs } from '../../lib/api.js';
import { fmtDate } from '../../lib/format.js';
import { Alert, Async, Pagination, StatusBadge } from '../../components/ui.jsx';

/** Başvurular (PENDING varsayılan) ve tüm dernek yönetimi aynı bileşenle, farklı başlangıç filtresiyle sunulur. */
export default function AdminAssociations({ initialStatus = '', title }) {
  const [status, setStatus] = useState(initialStatus);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const list = useFetch(`/admin/associations${qs({ status, q, page })}`);
  const { message, run } = useAction();

  const call = async (id, verb, body, text) => { await run(() => api.post(`/admin/associations/${id}/${verb}`, body), text); list.reload(); };
  const reject = (a) => { const reason = window.prompt('Ret nedeni (en az 5 karakter):'); if (reason) call(a.id, 'decision', { decision: 'REJECTED', reason }, 'Dernek reddedildi.'); };
  const suspend = (a) => { const reason = window.prompt('Askıya alma nedeni:'); if (reason) call(a.id, 'suspend', { reason }, 'Dernek askıya alındı.'); };

  return (
    <div className="stack">
      <h1>{title}</h1>
      <div className="filters card flat">
        <div className="field"><label htmlFor="q">Dernek adı</label><input id="q" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <div className="field"><label htmlFor="st">Durum</label>
          <select id="st" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Tümü</option>{['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((s) => <option key={s} value={s}>{s === 'PENDING' ? 'Onay bekleyen' : s === 'APPROVED' ? 'Onaylı' : s === 'REJECTED' ? 'Reddedilen' : 'Askıdaki'}</option>)}
          </select></div>
      </div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={list} empty="Kayıt bulunamadı.">
        <div className="table-wrap"><table>
          <thead><tr><th>Dernek</th><th>Yönetici</th><th>Başvuru</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody>{list.data?.map((a) => (
            <tr key={a.id}>
              <td><strong>{a.status === 'APPROVED' ? <Link to={`/dernekler/${a.id}`}>{a.name}</Link> : a.name}</strong><div className="small muted">{a.category?.name} · {a.city}</div>
                <details><summary className="small">Ayrıntılar</summary><p className="small">{a.description}</p><p className="small"><strong>Doğrulama bilgisi:</strong> {a.verificationInfo || '—'}</p><p className="small">{a.contactEmail} {a.contactPhone}</p>{a.rejectionReason && <p className="small"><strong>Neden:</strong> {a.rejectionReason}</p>}</details></td>
              <td className="small">{a.managers.map((m) => m.user.email).join(', ')}</td>
              <td>{fmtDate(a.createdAt)}</td><td><StatusBadge status={a.status} /></td>
              <td><div className="row">
                {['PENDING', 'REJECTED'].includes(a.status) && <button className="btn sm" onClick={() => call(a.id, 'decision', { decision: 'APPROVED' }, 'Dernek onaylandı.')}>Onayla</button>}
                {a.status === 'PENDING' && <button className="btn danger sm" onClick={() => reject(a)}>Reddet</button>}
                {a.status === 'APPROVED' && <button className="btn danger sm" onClick={() => suspend(a)}>Askıya al</button>}
                {a.status === 'SUSPENDED' && <button className="btn sm" onClick={() => call(a.id, 'reactivate', {}, 'Dernek yeniden etkinleştirildi.')}>Yeniden etkinleştir</button>}
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
        <Pagination meta={list.meta} onPage={setPage} />
      </Async>
    </div>
  );
}
