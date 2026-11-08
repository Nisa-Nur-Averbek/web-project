import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api, qs } from '../../lib/api.js';
import { ROLE_LABELS, fmtDate, fmtDateTime } from '../../lib/format.js';
import { Alert, Async, Pagination, StatusBadge } from '../../components/ui.jsx';

const Table = ({ head, children }) => <div className="table-wrap"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;

export function Users() {
  const [q, setQ] = useState(''); const [role, setRole] = useState(''); const [page, setPage] = useState(1);
  const list = useFetch(`/admin/users${qs({ q, role, page })}`);
  const { message, run } = useAction();
  const toggle = async (u) => { await run(() => api.patch(`/admin/users/${u.id}`, { isActive: !u.isActive }), u.isActive ? 'Hesap devre dışı bırakıldı.' : 'Hesap etkinleştirildi.'); list.reload(); };
  return (
    <div className="stack">
      <h1>Kullanıcı yönetimi</h1>
      <div className="filters card flat">
        <div className="field"><label htmlFor="uq">E-posta ara</label><input id="uq" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <div className="field"><label htmlFor="ur">Rol</label><select id="ur" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}><option value="">Tümü</option>{Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      </div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={list} empty="Kullanıcı bulunamadı.">
        <Table head={['Kullanıcı', 'Rol', 'Kayıt', 'Durum', '']}>
          {list.data?.map((u) => (
            <tr key={u.id}><td>{u.profile ? `${u.profile.firstName} ${u.profile.lastName}` : '—'}<div className="small muted">{u.email}</div></td><td>{ROLE_LABELS[u.role]}</td><td>{fmtDate(u.createdAt)}</td>
              <td><span className={`badge ${u.isActive ? 'ok' : 'bad'}`}>{u.isActive ? 'Aktif' : 'Devre dışı'}</span></td>
              <td>{u.role !== 'SUPERADMIN' && <button className="btn secondary sm" onClick={() => toggle(u)}>{u.isActive ? 'Devre dışı bırak' : 'Etkinleştir'}</button>}</td></tr>
          ))}
        </Table>
        <Pagination meta={list.meta} onPage={setPage} />
      </Async>
    </div>
  );
}

export function AdminJobs() {
  const [status, setStatus] = useState(''); const [q, setQ] = useState(''); const [page, setPage] = useState(1);
  const list = useFetch(`/admin/jobs${qs({ status, q, page })}`);
  const { message, run } = useAction();
  const takeDown = async (j) => { const reason = window.prompt('Kaldırma nedeni:'); if (!reason) return; await run(() => api.post(`/admin/jobs/${j.id}/take-down`, { reason }), 'İlan yayından kaldırıldı.'); list.reload(); };
  return (
    <div className="stack">
      <h1>İlan denetimi</h1>
      <div className="filters card flat">
        <div className="field"><label htmlFor="jq">Başlık</label><input id="jq" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <div className="field"><label htmlFor="js">Durum</label><select id="js" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Tümü</option>{['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED'].map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
      </div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={list} empty="İlan bulunamadı.">
        <Table head={['İlan', 'Dernek', 'Başvuru', 'Bildirim', 'Durum', '']}>
          {list.data?.map((j) => (
            <tr key={j.id}><td>{j.status === 'DRAFT' ? j.title : <Link to={`/ilanlar/${j.id}`}>{j.title}</Link>}</td><td>{j.association.name}</td><td>{j._count.applications}</td><td>{j._count.reports}</td><td><StatusBadge status={j.status} /></td>
              <td>{j.status === 'PUBLISHED' && <button className="btn danger sm" onClick={() => takeDown(j)}>Yayından kaldır</button>}</td></tr>
          ))}
        </Table>
        <Pagination meta={list.meta} onPage={setPage} />
      </Async>
    </div>
  );
}

export function Categories() {
  const list = useFetch('/admin/categories');
  const [name, setName] = useState('');
  const { message, run } = useAction();
  const add = async (e) => { e.preventDefault(); if (await run(() => api.post('/admin/categories', { name }), 'Kategori eklendi.')) { setName(''); list.reload(); } };
  const patch = async (c, body) => { await run(() => api.patch(`/admin/categories/${c.id}`, body), 'Kategori güncellendi.'); list.reload(); };
  return (
    <div className="stack">
      <h1>Kategori yönetimi</h1>
      <form className="row card flat" onSubmit={add}>
        <div className="field" style={{ margin: 0, flex: 1 }}><label htmlFor="cn">Yeni kategori</label><input id="cn" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></div>
        <button className="btn" style={{ alignSelf: 'end' }}>Ekle</button>
      </form>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={list} empty="Kategori yok.">
        <Table head={['Kategori', 'Dernek', 'İlan', 'Durum', '']}>
          {list.data?.map((c) => (
            <tr key={c.id}><td>{c.name}</td><td>{c._count.associations}</td><td>{c._count.jobs}</td><td><span className={`badge ${c.isActive ? 'ok' : 'muted'}`}>{c.isActive ? 'Aktif' : 'Pasif'}</span></td>
              <td><div className="row"><button className="btn secondary sm" onClick={() => patch(c, { isActive: !c.isActive })}>{c.isActive ? 'Pasifleştir' : 'Etkinleştir'}</button>
                <button className="btn ghost sm" onClick={() => { const n = window.prompt('Yeni ad:', c.name); if (n && n !== c.name) patch(c, { name: n }); }}>Yeniden adlandır</button></div></td></tr>
          ))}
        </Table>
      </Async>
    </div>
  );
}

export function Reports() {
  const [status, setStatus] = useState('OPEN');
  const list = useFetch(`/admin/reports${qs({ status })}`);
  const { message, run } = useAction();
  const resolve = async (r, st) => { const note = window.prompt('Not (isteğe bağlı):') ?? ''; await run(() => api.post(`/admin/reports/${r.id}/resolve`, { status: st, note: note || null }), 'Bildirim sonuçlandırıldı.'); list.reload(); };
  return (
    <div className="stack">
      <div className="row between"><h1>Bildirilen içerikler</h1>
        <select aria-label="Durum" value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: 'auto' }}><option value="OPEN">Açık</option><option value="RESOLVED">Çözüldü</option><option value="DISMISSED">Reddedildi</option><option value="">Tümü</option></select></div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={list} empty="Bildirim yok.">
        <Table head={['İçerik', 'Neden', 'Bildiren', 'Tarih', 'Durum', '']}>
          {list.data?.map((r) => (
            <tr key={r.id}>
              <td>{r.job ? <Link to={`/ilanlar/${r.job.id}`}>İlan: {r.job.title}</Link> : r.association ? <Link to={`/dernekler/${r.association.id}`}>Dernek: {r.association.name}</Link> : '—'}</td>
              <td>{r.reason}</td><td className="small">{r.reporter.email}</td><td>{fmtDateTime(r.createdAt)}</td><td><StatusBadge status={r.status} /></td>
              <td>{r.status === 'OPEN' && <div className="row"><button className="btn sm" onClick={() => resolve(r, 'RESOLVED')}>Çözüldü</button><button className="btn secondary sm" onClick={() => resolve(r, 'DISMISSED')}>Reddet</button></div>}</td>
            </tr>
          ))}
        </Table>
      </Async>
    </div>
  );
}

export function AuditLog() {
  const [page, setPage] = useState(1);
  const list = useFetch(`/admin/audit-logs${qs({ page })}`);
  return (
    <div className="stack">
      <h1>İşlem geçmişi</h1>
      <Async state={list} empty="Kayıt yok.">
        <Table head={['Tarih', 'İşlemi yapan', 'İşlem', 'Nesne', 'Ayrıntı']}>
          {list.data?.map((l) => <tr key={l.id}><td>{fmtDateTime(l.createdAt)}</td><td className="small">{l.actor?.email ?? '—'}</td><td>{l.action}</td><td>{l.entityType} #{l.entityId}</td><td className="small">{l.details ? JSON.stringify(l.details) : ''}</td></tr>)}
        </Table>
        <Pagination meta={list.meta} onPage={setPage} />
      </Async>
    </div>
  );
}
