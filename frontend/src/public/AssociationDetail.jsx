import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api, assetUrl } from '../../lib/api.js';
import { Alert, Async, Spinner, StatusBadge } from '../../components/ui.jsx';
import { JobCard } from '../../components/Cards.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export function ReportBox({ path }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const { busy, message, run } = useAction();
  const send = async (e) => {
    e.preventDefault();
    const r = await run(() => api.post(path, { reason }), 'Bildiriminiz alındı. Teşekkür ederiz.');
    if (r) { setOpen(false); setReason(''); }
  };
  return (
    <div>
      <Alert type="ok">{message?.type === 'ok' && message.text}</Alert>
      {!open ? <button className="btn ghost sm" onClick={() => setOpen(true)}>⚑ Uygunsuz içerik bildir</button> : (
        <form onSubmit={send} className="card flat">
          <div className="field"><label htmlFor="reason">Bildirim nedeni</label><textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} maxLength={500} /></div>
          <Alert>{message?.type === 'error' && message.text}</Alert>
          <div className="row"><button className="btn sm" disabled={busy}>{busy ? 'Gönderiliyor…' : 'Gönder'}</button><button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>Vazgeç</button></div>
        </form>
      )}
    </div>
  );
}

export default function AssociationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const assoc = useFetch(`/associations/${id}`);
  const jobs = useFetch(`/jobs?associationId=${id}&pageSize=20`);
  const { busy, message, run } = useAction();

  const join = async () => { if (await run(() => api.post(`/associations/${id}/join`, {}), 'Üyelik başvurunuz gönderildi.')) assoc.reload(); };
  if (assoc.loading) return <Spinner />;
  if (assoc.error) return <Alert>{assoc.error}</Alert>;
  const a = assoc.data;
  const app = a.myMembershipApplication;

  return (
    <div className="stack">
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="card-cover" style={{ height: 180, ...(a.coverUrl ? { backgroundImage: `url(${assetUrl(a.coverUrl)})` } : {}) }} />
        <div className="card-body">
          {a.logoUrl ? <img className="avatar" style={{ width: 80, height: 80 }} src={assetUrl(a.logoUrl)} alt={`${a.name} logosu`} /> : <div className="avatar" style={{ width: 80, height: 80 }} aria-hidden="true">{a.name[0]}</div>}
          <div className="row between" style={{ marginTop: '.75rem' }}>
            <div><h1 style={{ marginBottom: 0 }}>{a.name}</h1><p className="muted">{a.category?.name} · {a.city} · {a.memberCount} aktif üye</p></div>
            <div>
              {!user && <Link className="btn" to="/giris" state={{ from: `/dernekler/${id}` }}>Katılmak için giriş yapın</Link>}
              {user?.role === 'VOLUNTEER' && (
                a.myMembership ? <StatusBadge status="ACTIVE" />
                  : app?.status === 'PENDING' ? <span className="badge warn">Başvurunuz inceleniyor</span>
                  : <button className="btn" onClick={join} disabled={busy}>{busy ? 'Gönderiliyor…' : 'Derneğe Katıl'}</button>
              )}
            </div>
          </div>
          <Alert type={message?.type}>{message?.text}</Alert>
          {user?.role === 'VOLUNTEER' && app && app.status !== 'PENDING' && !a.myMembership && <p className="small muted">Son üyelik başvurunuzun durumu: <StatusBadge status={app.status} /></p>}
          <p style={{ whiteSpace: 'pre-line' }}>{a.description}</p>
          <p className="small muted">İletişim: {a.contactEmail}{a.contactPhone && ` · ${a.contactPhone}`}{a.website && <> · <a href={a.website} target="_blank" rel="noopener noreferrer">{a.website}</a></>}</p>
          {a.address && <p className="small muted">Adres: {a.address}</p>}
          {user && <ReportBox path={`/associations/${id}/report`} />}
        </div>
      </div>
      <h2>Açık gönüllülük ilanları</h2>
      <Async state={jobs} empty="Bu derneğin şu anda açık ilanı yok.">
        <div className="grid cols-3">{jobs.data?.map((j) => <JobCard key={j.id} job={j} />)}</div>
      </Async>
    </div>
  );
}
