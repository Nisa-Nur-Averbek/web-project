import { useState } from 'react';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api, qs } from '../../lib/api.js';
import { fmtDate } from '../../lib/format.js';
import { Alert, Async, StatusBadge, Tags } from '../../components/ui.jsx';

/** Gönüllü bilgisi: izin verilmeyen alanlar API yanıtında zaten bulunmaz; burada yalnızca gelenler gösterilir. */
function Applicant({ v }) {
  return (
    <div>
      <strong>{v.firstName} {v.lastName}</strong>
      <div className="small muted">
        {v.email && <div>✉ {v.email}</div>}{v.phone && <div>☎ {v.phone}</div>}
        {v.city && <div>📍 {v.city}</div>}{v.profession && <div>💼 {v.profession}</div>}
      </div>
      <Tags items={v.skills} />
      {v.experiences?.length > 0 && <div className="small">Kendi beyan ettiği deneyimler (doğrulanmamış): {v.experiences.map((e) => e.title).join(', ')}</div>}
      {(v.sharedFields?.length ?? 0) === 0 && <div className="small muted">Gönüllü ek bilgi paylaşmadı.</div>}
    </div>
  );
}
const Table = ({ head, children }) => <div className="table-wrap"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;

export function MembershipRequests() {
  const [status, setStatus] = useState('PENDING');
  const list = useFetch(`/manager/membership-applications${qs({ status })}`);
  const { message, run } = useAction();
  const decide = (id, decision) => async () => { await run(() => api.post(`/manager/membership-applications/${id}/decision`, { decision }), decision === 'APPROVED' ? 'Üyelik onaylandı.' : 'Başvuru reddedildi.'); list.reload(); };
  return (
    <div className="stack">
      <div className="row between"><h1>Üyelik başvuruları</h1>
        <select aria-label="Duruma göre filtrele" value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 'auto' }}>
          <option value="PENDING">Bekleyenler</option><option value="APPROVED">Onaylananlar</option><option value="REJECTED">Reddedilenler</option><option value="">Tümü</option>
        </select></div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={list} empty="Bu kriterde başvuru yok.">
        <Table head={['Gönüllü', 'Not', 'Tarih', 'Durum', '']}>
          {list.data?.map((a) => (
            <tr key={a.id}>
              <td><Applicant v={a.volunteer} /></td><td>{a.message ?? '—'}</td><td>{fmtDate(a.createdAt)}</td><td><StatusBadge status={a.status} /></td>
              <td>{a.status === 'PENDING' && <div className="row"><button className="btn sm" onClick={decide(a.id, 'APPROVED')}>Kabul et</button><button className="btn danger sm" onClick={decide(a.id, 'REJECTED')}>Reddet</button></div>}</td>
            </tr>
          ))}
        </Table>
      </Async>
    </div>
  );
}

export function Members() {
  const list = useFetch('/manager/members');
  return (
    <div className="stack">
      <h1>Aktif üyeler</h1>
      <Async state={list} empty="Henüz aktif üyeniz yok.">
        <Table head={['Üye', 'Katılma tarihi']}>
          {list.data?.map((m) => <tr key={m.id}><td><Applicant v={m.volunteer} /></td><td>{fmtDate(m.joinedAt)}</td></tr>)}
        </Table>
      </Async>
    </div>
  );
}

export function JobRequests() {
  const [status, setStatus] = useState('PENDING');
  const list = useFetch(`/manager/job-applications${qs({ status })}`);
  const { message, run } = useAction();
  const decide = (id, decision) => async () => { await run(() => api.post(`/manager/job-applications/${id}/decision`, { decision }), decision === 'ACCEPTED' ? 'Başvuru kabul edildi.' : 'Başvuru reddedildi.'); list.reload(); };
  return (
    <div className="stack">
      <div className="row between"><h1>İlan başvuruları</h1>
        <select aria-label="Duruma göre filtrele" value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 'auto' }}>
          <option value="PENDING">Bekleyenler</option><option value="ACCEPTED">Kabul edilenler</option><option value="REJECTED">Reddedilenler</option><option value="COMPLETED">Tamamlananlar</option><option value="">Tümü</option>
        </select></div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <p className="muted small">Kabul etmek faaliyetin tamamlandığı anlamına gelmez; tamamlanan katılımlar “Faaliyet doğrulama” sayfasından doğrulanır.</p>
      <Async state={list} empty="Bu kriterde başvuru yok.">
        <Table head={['Gönüllü', 'İlan', 'Başvuru tarihi', 'Durum', '']}>
          {list.data?.map((a) => (
            <tr key={a.id}>
              <td><Applicant v={a.volunteer} /></td><td>{a.job.title}<div className="small muted">{fmtDate(a.job.startDate)}</div></td><td>{fmtDate(a.createdAt)}</td><td><StatusBadge status={a.status} /></td>
              <td>{a.status === 'PENDING' && a.job.status !== 'CANCELLED' && <div className="row"><button className="btn sm" onClick={decide(a.id, 'ACCEPTED')}>Kabul et</button><button className="btn danger sm" onClick={decide(a.id, 'REJECTED')}>Reddet</button></div>}</td>
            </tr>
          ))}
        </Table>
      </Async>
    </div>
  );
}

export function VerifyParticipation() {
  const list = useFetch('/manager/job-applications?status=ACCEPTED');
  const done = useFetch('/manager/job-applications?status=COMPLETED');
  const [roles, setRoles] = useState({});
  const { message, run } = useAction();
  const verify = (a) => async () => {
    await run(() => api.post(`/manager/job-applications/${a.id}/verify`, { roleDescription: roles[a.id] || null }), 'Katılım doğrulandı ve gönüllüye bildirim gönderildi.');
    list.reload(); done.reload();
  };
  const ended = (a) => new Date(a.job.endDate) <= new Date();
  return (
    <div className="stack">
      <h1>Faaliyet katılımı doğrulama</h1>
      <p className="muted small">Yalnızca faaliyeti tamamlanmış ve kabul edilmiş katılımlar doğrulanabilir. Doğrulanan kayıt gönüllünün geçmişinde “doğrulanmış” olarak görünür.</p>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={list} empty="Doğrulama bekleyen kabul edilmiş katılım yok.">
        <Table head={['Gönüllü', 'Faaliyet', 'Bitiş', 'Görev (isteğe bağlı)', '']}>
          {list.data?.map((a) => (
            <tr key={a.id}>
              <td><Applicant v={a.volunteer} /></td><td>{a.job.title}</td><td>{fmtDate(a.job.endDate)}</td>
              <td><input aria-label="Görev açıklaması" value={roles[a.id] ?? ''} onChange={(e) => setRoles({ ...roles, [a.id]: e.target.value })} maxLength={255} /></td>
              <td>{ended(a) ? <button className="btn sm" onClick={verify(a)}>Katılımı doğrula</button> : <span className="small muted">Faaliyet henüz bitmedi</span>}</td>
            </tr>
          ))}
        </Table>
      </Async>
      <h2>Doğrulananlar</h2>
      <Async state={done} empty="Henüz doğrulanmış katılım yok.">
        <Table head={['Gönüllü', 'Faaliyet', 'Doğrulama']}>
          {done.data?.map((a) => <tr key={a.id}><td><Applicant v={a.volunteer} /></td><td>{a.job.title}</td><td><span className="badge verified">Doğrulandı</span> {fmtDate(a.activity?.verifiedAt)}</td></tr>)}
        </Table>
      </Async>
    </div>
  );
}
