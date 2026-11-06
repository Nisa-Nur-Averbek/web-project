import { Link, useParams } from 'react-router-dom';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api } from '../../lib/api.js';
import { fmtDate } from '../../lib/format.js';
import { Alert, Spinner, StatusBadge, Tags } from '../../components/ui.jsx';
import { ReportBox } from './AssociationDetail.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function JobDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const job = useFetch(`/jobs/${id}`);
  const { busy, message, run } = useAction();

  if (job.loading) return <Spinner />;
  if (job.error) return <Alert>{job.error}</Alert>;
  const j = job.data;
  const isVolunteer = user?.role === 'VOLUNTEER';

  const apply = async () => { if (await run(() => api.post(`/jobs/${id}/apply`, {}), 'Başvurunuz gönderildi.')) job.reload(); };
  const toggleFav = async () => {
    await run(() => (j.isFavorite ? api.del(`/me/favorites/${id}`) : api.put(`/me/favorites/${id}`)));
    job.reload();
  };

  let action;
  if (!user) action = <Link className="btn" to="/giris" state={{ from: `/ilanlar/${id}` }}>Başvurmak için giriş yapın</Link>;
  else if (!isVolunteer) action = <span className="muted small">Başvurular gönüllü hesaplarla yapılır.</span>;
  else if (j.myApplication) action = <span>Başvurunuz: <StatusBadge status={j.myApplication.status} /></span>;
  else if (!j.isOpen) action = <span className="badge muted">Başvuruya kapalı</span>;
  else if (!j.isMember) action = <Link className="btn" to={`/dernekler/${j.association.id}`}>Önce derneğe üye olun</Link>;
  else action = <button className="btn" onClick={apply} disabled={busy}>{busy ? 'Gönderiliyor…' : 'Başvur'}</button>;

  return (
    <div className="card stack">
      <div className="row between">
        <div>
          <h1 style={{ marginBottom: '.2rem' }}>{j.title}</h1>
          <p className="muted"><Link to={`/dernekler/${j.association.id}`}>{j.association.name}</Link> · {j.category?.name} · {j.city}</p>
        </div>
        {j.status !== 'PUBLISHED' && <StatusBadge status={j.status} />}
      </div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <div className="grid cols-4">
        <div><strong>Başlangıç</strong><br />{fmtDate(j.startDate)}</div>
        <div><strong>Bitiş</strong><br />{fmtDate(j.endDate)}</div>
        <div><strong>Son başvuru</strong><br />{fmtDate(j.applicationDeadline)}</div>
        <div><strong>Kontenjan</strong><br />{j.acceptedCount} / {j.quota} dolu</div>
      </div>
      <div><h3>Açıklama</h3><p style={{ whiteSpace: 'pre-line' }}>{j.description}</p></div>
      {j.requiredSkills?.length > 0 && <div><h3>Gerekli beceriler</h3><Tags items={j.requiredSkills} /></div>}
      {j.conditions && <div><h3>Katılım koşulları</h3><p style={{ whiteSpace: 'pre-line' }}>{j.conditions}</p></div>}
      <div className="row">
        {action}
        {isVolunteer && <button className="btn secondary" onClick={toggleFav} disabled={busy}>{j.isFavorite ? '★ Favorilerde' : '☆ Favorilere ekle'}</button>}
      </div>
      {user && <ReportBox path={`/jobs/${id}/report`} />}
    </div>
  );
}
