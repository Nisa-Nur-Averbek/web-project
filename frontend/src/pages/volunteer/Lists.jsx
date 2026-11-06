import { Link } from 'react-router-dom';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api } from '../../lib/api.js';
import { fmtDate } from '../../lib/format.js';
import { Alert, Async, ConfirmButton, StatusBadge } from '../../components/ui.jsx';
import { JobCard } from '../../components/Cards.jsx';

export function Favorites() {
  const favs = useFetch('/me/favorites');
  const { message, run } = useAction();
  const remove = async (job) => { await run(() => api.del(`/me/favorites/${job.id}`)); favs.reload(); };
  return (
    <div className="stack">
      <h1>Favorilerim</h1>
      <Alert>{message?.type === 'error' && message.text}</Alert>
      <Async state={favs} empty={<>Henüz favori ilanınız yok. <Link to="/ilanlar">İlanlara göz atın</Link>.</>}>
        <div className="grid cols-3">{favs.data?.map((j) => <JobCard key={j.id} job={j} onFavorite={remove} />)}</div>
      </Async>
    </div>
  );
}

function Table({ head, children }) {
  return <div className="table-wrap"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

export function MembershipApplications() {
  const list = useFetch('/me/membership-applications');
  const { message, run } = useAction();
  const withdraw = async (id) => { await run(() => api.post(`/me/membership-applications/${id}/withdraw`)); list.reload(); };
  return (
    <div className="stack">
      <h1>Üyelik başvurularım</h1>
      <Alert>{message?.type === 'error' && message.text}</Alert>
      <Async state={list} empty="Henüz bir derneğe üyelik başvurusu yapmadınız.">
        <Table head={['Dernek', 'Başvuru tarihi', 'Durum', '']}>
          {list.data?.map((a) => (
            <tr key={a.id}>
              <td><Link to={`/dernekler/${a.association.id}`}>{a.association.name}</Link></td>
              <td>{fmtDate(a.createdAt)}</td>
              <td><StatusBadge status={a.status} /></td>
              <td>{a.status === 'PENDING' && <ConfirmButton className="btn secondary sm" message="Başvuruyu geri çekmek istiyor musunuz?" onConfirm={() => withdraw(a.id)}>Geri çek</ConfirmButton>}</td>
            </tr>
          ))}
        </Table>
      </Async>
    </div>
  );
}

export function Memberships() {
  const list = useFetch('/me/memberships');
  const { message, run } = useAction();
  const leave = async (id) => { await run(() => api.post(`/me/memberships/${id}/leave`), 'Üyelikten ayrıldınız.'); list.reload(); };
  return (
    <div className="stack">
      <h1>Üyeliklerim</h1>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={list} empty={<>Henüz üyeliğiniz yok. <Link to="/dernekler">Dernekleri keşfedin</Link>.</>}>
        <Table head={['Dernek', 'Katılma tarihi', 'Durum', '']}>
          {list.data?.map((m) => (
            <tr key={m.id}>
              <td><Link to={`/dernekler/${m.association.id}`}>{m.association.name}</Link></td>
              <td>{fmtDate(m.joinedAt)}</td>
              <td><StatusBadge status={m.status} /></td>
              <td>{m.status === 'ACTIVE' && <ConfirmButton className="btn secondary sm" message="Bu dernekten ayrılmak istiyor musunuz? Bu derneğe ait bekleyen ilan başvurularınız geri çekilir." onConfirm={() => leave(m.id)}>Ayrıl</ConfirmButton>}</td>
            </tr>
          ))}
        </Table>
      </Async>
    </div>
  );
}

export function JobApplications() {
  const list = useFetch('/me/job-applications');
  const { message, run } = useAction();
  const withdraw = async (id) => { await run(() => api.post(`/me/job-applications/${id}/withdraw`)); list.reload(); };
  return (
    <div className="stack">
      <h1>İlan başvurularım</h1>
      <Alert>{message?.type === 'error' && message.text}</Alert>
      <Async state={list} empty={<>Henüz bir ilana başvurmadınız. <Link to="/ilanlar">İlanlara göz atın</Link>.</>}>
        <Table head={['İlan', 'Dernek', 'Tarih', 'Durum', '']}>
          {list.data?.map((a) => (
            <tr key={a.id}>
              <td><Link to={`/ilanlar/${a.job.id}`}>{a.job.title}</Link>{a.job.status === 'CANCELLED' && <> <span className="badge bad">İlan iptal</span></>}</td>
              <td>{a.job.association.name}</td>
              <td>{fmtDate(a.job.startDate)}</td>
              <td><StatusBadge status={a.status} />{a.decisionNote && <div className="small muted">{a.decisionNote}</div>}</td>
              <td>{['PENDING', 'ACCEPTED'].includes(a.status) && <ConfirmButton className="btn secondary sm" message="Başvuruyu geri çekmek istiyor musunuz?" onConfirm={() => withdraw(a.id)}>Geri çek</ConfirmButton>}</td>
            </tr>
          ))}
        </Table>
      </Async>
    </div>
  );
}

export function History() {
  const h = useFetch('/me/history');
  return (
    <div className="stack">
      <h1>Gönüllülük geçmişim</h1>
      <Async state={h}>
        <div className="card stack">
          <h2>✔ Dernekler tarafından doğrulanmış faaliyetler</h2>
          {h.data?.verified.length === 0 ? <p className="muted">Henüz doğrulanmış faaliyetiniz yok. Bir faaliyete katılıp tamamlandığında dernek katılımınızı doğrulayabilir.</p> : (
            <ul>{h.data?.verified.map((v) => (
              <li key={v.id}><strong>{v.title}</strong> <span className="badge verified">Doğrulandı</span><br />
                <span className="small muted">{v.association.name} · {fmtDate(v.activityDate)}{v.roleDescription && ` · Görev: ${v.roleDescription}`} · Doğrulayan: {v.verifiedByName || '—'} ({fmtDate(v.verifiedAt)})</span></li>
            ))}</ul>
          )}
        </div>
        <div className="card stack">
          <h2>Kendi eklediğim deneyimler</h2>
          <p className="muted small">Bu kayıtlar sizin beyanınızdır; dernek tarafından doğrulanmamıştır.</p>
          {h.data?.selfReported.length === 0 ? <p className="muted">Kendi eklediğiniz deneyim yok. Profilim sayfasından ekleyebilirsiniz.</p> : (
            <ul>{h.data?.selfReported.map((e) => <li key={e.id}><strong>{e.title}</strong> — {e.organization} <span className="badge muted">Doğrulanmamış</span></li>)}</ul>
          )}
        </div>
      </Async>
    </div>
  );
}
