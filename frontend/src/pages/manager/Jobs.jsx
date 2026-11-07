import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api, fieldErrors } from '../../lib/api.js';
import { fmtDate, toDateInput } from '../../lib/format.js';
import { Alert, Async, ConfirmButton, Field, Spinner, StatusBadge } from '../../components/ui.jsx';

export function JobList() {
  const jobs = useFetch('/manager/jobs');
  const { message, run } = useAction();
  const act = (id, verb, text) => async () => { await run(() => api.post(`/manager/jobs/${id}/${verb}`), text); jobs.reload(); };
  return (
    <div className="stack">
      <div className="row between"><h1>İlanlar</h1><Link className="btn" to="/dernek-paneli/ilanlar/yeni">+ Yeni ilan</Link></div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Async state={jobs} empty="Henüz ilan oluşturmadınız.">
        <div className="table-wrap"><table>
          <thead><tr><th>Başlık</th><th>Tarih</th><th>Son başvuru</th><th>Kontenjan</th><th>Başvuru</th><th>Durum</th><th>İşlem</th></tr></thead>
          <tbody>{jobs.data?.map((j) => (
            <tr key={j.id}>
              <td><Link to={`/ilanlar/${j.id}`}>{j.title}</Link></td>
              <td>{fmtDate(j.startDate)}</td><td>{fmtDate(j.applicationDeadline)}</td>
              <td>{j.acceptedCount}/{j.quota}</td><td>{j._count.applications}</td>
              <td><StatusBadge status={j.status} /></td>
              <td><div className="row">
                {['DRAFT', 'PUBLISHED'].includes(j.status) && <Link className="btn secondary sm" to={`/dernek-paneli/ilanlar/${j.id}/duzenle`}>Düzenle</Link>}
                {j.status === 'DRAFT' && <button className="btn sm" onClick={act(j.id, 'publish', 'İlan yayımlandı.')}>Yayımla</button>}
                {j.status === 'PUBLISHED' && <ConfirmButton className="btn secondary sm" message="İlan başvuruya kapatılsın mı?" onConfirm={act(j.id, 'close', 'İlan kapatıldı.')}>Kapat</ConfirmButton>}
                {['DRAFT', 'PUBLISHED', 'CLOSED'].includes(j.status) && <ConfirmButton className="btn danger sm" message="İlan iptal edilsin mi? Bekleyen ve kabul edilmiş başvurular reddedilir ve gönüllülere bildirim gider." onConfirm={act(j.id, 'cancel', 'İlan iptal edildi.')}>İptal et</ConfirmButton>}
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      </Async>
    </div>
  );
}

const EMPTY = { title: '', description: '', categoryId: '', city: '', startDate: '', endDate: '', applicationDeadline: '', quota: 10, requiredSkills: '', conditions: '' };

export function JobForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const cats = useFetch('/categories');
  const existing = useFetch(id ? `/manager/jobs/${id}` : null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const { busy, message, run } = useAction();

  useEffect(() => {
    const j = existing.data;
    if (j) setForm({ title: j.title, description: j.description, categoryId: String(j.categoryId), city: j.city, startDate: toDateInput(j.startDate), endDate: toDateInput(j.endDate), applicationDeadline: toDateInput(j.applicationDeadline), quota: j.quota, requiredSkills: (j.requiredSkills ?? []).join(', '), conditions: j.conditions ?? '' });
  }, [existing.data]);

  if (id && existing.loading) return <Spinner />;
  if (id && existing.error) return <Alert>{existing.error}</Alert>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    const body = { ...form, categoryId: Number(form.categoryId), quota: Number(form.quota), requiredSkills: form.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean), conditions: form.conditions || null };
    const ok = await run(async () => {
      try { return id ? await api.patch(`/manager/jobs/${id}`, body) : await api.post('/manager/jobs', body); }
      catch (err) { setErrors(fieldErrors(err)); throw err; }
    });
    if (ok) navigate('/dernek-paneli/ilanlar');
  };

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h1>{id ? 'İlanı düzenle' : 'Yeni ilan'}</h1>
      {!id && <p className="muted small">İlan önce taslak olarak kaydedilir; listeden yayımlayabilirsiniz.</p>}
      <Alert type={message?.type}>{message?.text}</Alert>
      <Field label="Başlık" id="title" error={errors.title}><input id="title" value={form.title} onChange={set('title')} required /></Field>
      <Field label="Açıklama" id="desc" error={errors.description}><textarea id="desc" value={form.description} onChange={set('description')} required /></Field>
      <div className="grid cols-2">
        <Field label="Kategori" id="cat" error={errors.categoryId}><select id="cat" value={form.categoryId} onChange={set('categoryId')} required><option value="">Seçin…</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Şehir / konum" id="city" error={errors.city}><input id="city" value={form.city} onChange={set('city')} required /></Field>
        <Field label="Başlangıç tarihi" id="sd" error={errors.startDate}><input id="sd" type="date" value={form.startDate} onChange={set('startDate')} required /></Field>
        <Field label="Bitiş tarihi" id="ed" error={errors.endDate}><input id="ed" type="date" value={form.endDate} onChange={set('endDate')} required /></Field>
        <Field label="Son başvuru tarihi" id="dl" error={errors.applicationDeadline}><input id="dl" type="date" value={form.applicationDeadline} onChange={set('applicationDeadline')} required /></Field>
        <Field label="Kontenjan" id="q" error={errors.quota}><input id="q" type="number" min="1" value={form.quota} onChange={set('quota')} required /></Field>
      </div>
      <Field label="Gerekli beceriler" id="sk" hint="Virgülle ayırın."><input id="sk" value={form.requiredSkills} onChange={set('requiredSkills')} /></Field>
      <Field label="Katılım koşulları" id="cond" error={errors.conditions}><textarea id="cond" value={form.conditions} onChange={set('conditions')} /></Field>
      <div className="row"><button className="btn" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button><Link className="btn ghost" to="/dernek-paneli/ilanlar">Vazgeç</Link></div>
    </form>
  );
}
