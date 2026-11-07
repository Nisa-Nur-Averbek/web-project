import { useEffect, useState } from 'react';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api, assetUrl, fieldErrors } from '../../lib/api.js';
import { Alert, Field, Spinner, StatusBadge } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { AssociationStatusBanner } from './Overview.jsx';

const EMPTY = { name: '', description: '', categoryId: '', city: '', address: '', contactEmail: '', contactPhone: '', website: '', verificationInfo: '' };

function ImageUpload({ label, path, current, onDone }) {
  const { busy, message, run } = useAction();
  const [preview, setPreview] = useState(null);
  const onChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return run(async () => { throw new Error('Yalnızca PNG, JPEG veya WebP yükleyebilirsiniz.'); });
    if (file.size > 2 * 1024 * 1024) return run(async () => { throw new Error("Dosya boyutu 2 MB'ı geçmemelidir."); });
    setPreview(URL.createObjectURL(file));
    await run(() => api.upload(path, file), `${label} güncellendi.`);
    onDone();
  };
  const shown = preview || assetUrl(current);
  return (
    <div className="card flat">
      <h3>{label}</h3>
      {shown ? <img src={shown} alt={`${label} önizleme`} style={{ maxWidth: '100%', maxHeight: 140, borderRadius: 8, marginBottom: '.75rem' }} /> : <p className="muted small">Henüz yüklenmedi.</p>}
      <Alert type={message?.type}>{message?.text}</Alert>
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onChange} disabled={busy} aria-label={`${label} dosyası seç`} />
      <p className="hint small muted">PNG, JPEG veya WebP · en fazla 2 MB</p>
    </div>
  );
}

export default function AssociationProfile() {
  const { user, refresh } = useAuth();
  const hasAssoc = !!user.association;
  const cats = useFetch('/categories');
  const assoc = useFetch(hasAssoc ? '/manager/association' : null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const { busy, message, run } = useAction();

  useEffect(() => {
    if (assoc.data) {
      const a = assoc.data;
      setForm({ name: a.name, description: a.description, categoryId: String(a.categoryId), city: a.city, address: a.address ?? '', contactEmail: a.contactEmail, contactPhone: a.contactPhone ?? '', website: a.website ?? '', verificationInfo: a.verificationInfo ?? '' });
    }
  }, [assoc.data]);

  if (hasAssoc && assoc.loading) return <Spinner />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const payload = () => ({ ...form, categoryId: Number(form.categoryId), address: form.address || null, contactPhone: form.contactPhone || null, website: form.website || null, verificationInfo: form.verificationInfo || null });

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    const ok = await run(async () => {
      try { return hasAssoc ? await api.patch('/manager/association', payload()) : await api.post('/manager/association', payload()); }
      catch (err) { setErrors(fieldErrors(err)); throw err; }
    }, hasAssoc ? 'Dernek bilgileri kaydedildi.' : 'Başvurunuz alındı. Superadmin incelemesinden sonra yayına alınacaktır.');
    if (ok) { await refresh(); assoc.reload(); }
  };
  const resubmit = async () => { if (await run(() => api.post('/manager/association/resubmit'), 'Başvurunuz yeniden incelemeye gönderildi.')) { await refresh(); assoc.reload(); } };
  const a = assoc.data;

  return (
    <div className="stack">
      <div className="row between"><h1>{hasAssoc ? 'Dernek profili' : 'Dernek kayıt başvurusu'}</h1>{hasAssoc && <StatusBadge status={user.association.status} />}</div>
      <AssociationStatusBanner association={user.association} />
      {a?.status === 'REJECTED' && <Alert>Ret nedeni: {a.rejectionReason}</Alert>}
      {a?.status === 'SUSPENDED' && a.rejectionReason && <Alert>Askıya alma nedeni: {a.rejectionReason}</Alert>}
      <form className="card" onSubmit={submit} noValidate>
        <Alert type={message?.type}>{message?.text}</Alert>
        <Field label="Dernek adı" id="name" error={errors.name}><input id="name" value={form.name} onChange={set('name')} required /></Field>
        <Field label="Açıklama" id="desc" error={errors.description} hint="Derneğinizi ve faaliyetlerinizi anlatın (en az 20 karakter)."><textarea id="desc" value={form.description} onChange={set('description')} required /></Field>
        <div className="grid cols-2">
          <Field label="Kategori" id="cat" error={errors.categoryId}>
            <select id="cat" value={form.categoryId} onChange={set('categoryId')} required><option value="">Seçin…</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </Field>
          <Field label="Şehir" id="city" error={errors.city}><input id="city" value={form.city} onChange={set('city')} required /></Field>
          <Field label="Adres" id="addr" error={errors.address}><input id="addr" value={form.address} onChange={set('address')} /></Field>
          <Field label="İletişim e-postası" id="mail" error={errors.contactEmail}><input id="mail" type="email" value={form.contactEmail} onChange={set('contactEmail')} required /></Field>
          <Field label="İletişim telefonu" id="tel" error={errors.contactPhone}><input id="tel" type="tel" value={form.contactPhone} onChange={set('contactPhone')} /></Field>
          <Field label="Web sitesi" id="web" error={errors.website} hint="https:// ile başlamalı"><input id="web" value={form.website} onChange={set('website')} /></Field>
        </div>
        <Field label="Doğrulama bilgileri" id="ver" hint="Dernek tüzüğü/kütük kaydı, dernek numarası vb. Yalnızca inceleme için superadmin tarafından görülür, herkese açık gösterilmez."><textarea id="ver" value={form.verificationInfo} onChange={set('verificationInfo')} /></Field>
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? 'Kaydediliyor…' : hasAssoc ? 'Kaydet' : 'Başvuruyu gönder'}</button>
          {a?.status === 'REJECTED' && <button type="button" className="btn secondary" onClick={resubmit} disabled={busy}>Yeniden incelemeye gönder</button>}
        </div>
      </form>
      {hasAssoc && a && (
        <div className="grid cols-2">
          <ImageUpload label="Logo" path="/manager/association/logo" current={a.logoUrl} onDone={assoc.reload} />
          <ImageUpload label="Kapak görseli" path="/manager/association/cover" current={a.coverUrl} onDone={assoc.reload} />
        </div>
      )}
    </div>
  );
}
