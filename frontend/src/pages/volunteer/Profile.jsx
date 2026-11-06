import { useEffect, useState } from 'react';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api, fieldErrors } from '../../lib/api.js';
import { Alert, Async, Field, Spinner } from '../../components/ui.jsx';

const toList = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export default function Profile() {
  const profile = useFetch('/me/profile');
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const { busy, message, run } = useAction();

  useEffect(() => {
    if (profile.data) {
      const p = profile.data;
      setForm({ firstName: p.firstName ?? '', lastName: p.lastName ?? '', phone: p.phone ?? '', city: p.city ?? '', profession: p.profession ?? '', skills: (p.skills ?? []).join(', '), interests: (p.interests ?? []).join(', ') });
    }
  }, [profile.data]);

  if (profile.loading || (!form && !profile.error)) return <Spinner />;
  if (profile.error) return <Alert>{profile.error}</Alert>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    try {
      await run(async () => {
        try {
          await api.put('/me/profile', { ...form, phone: form.phone || null, city: form.city || null, profession: form.profession || null, skills: toList(form.skills), interests: toList(form.interests) });
        } catch (err) { setErrors(fieldErrors(err)); throw err; }
      }, 'Profiliniz kaydedildi.');
    } catch { /* run mesajı gösterir */ }
  };

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h1>Profilim</h1>
      <p className="muted small">E-posta adresiniz: <strong>{profile.data.email}</strong>. Bu bilgilerden hangilerinin dernekler tarafından görüleceğini “Profil ve paylaşım izinleri” sayfasından belirlersiniz; ad ve soyad dışındaki hiçbir bilgi varsayılan olarak paylaşılmaz.</p>
      <Alert type={message?.type}>{message?.text}</Alert>
      <div className="grid cols-2">
        <Field label="Ad" id="fn" error={errors.firstName}><input id="fn" value={form.firstName} onChange={set('firstName')} required /></Field>
        <Field label="Soyad" id="ln" error={errors.lastName}><input id="ln" value={form.lastName} onChange={set('lastName')} required /></Field>
        <Field label="Telefon" id="ph" error={errors.phone}><input id="ph" type="tel" value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Şehir" id="ct"><input id="ct" value={form.city} onChange={set('city')} /></Field>
        <Field label="Meslek" id="pr"><input id="pr" value={form.profession} onChange={set('profession')} /></Field>
      </div>
      <Field label="Yetenekler" id="sk" hint="Virgülle ayırın. Örn: ilk yardım, fotoğrafçılık"><input id="sk" value={form.skills} onChange={set('skills')} /></Field>
      <Field label="İlgi alanları" id="in" hint="Virgülle ayırın."><input id="in" value={form.interests} onChange={set('interests')} /></Field>
      <button className="btn" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</button>
    </form>
  );
}

export function Experiences() {
  const list = useFetch('/me/experiences');
  const [form, setForm] = useState({ title: '', organization: '', description: '' });
  const { busy, message, run } = useAction();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const add = async (e) => {
    e.preventDefault();
    if (await run(() => api.post('/me/experiences', { ...form, description: form.description || null }), 'Deneyim eklendi.')) {
      setForm({ title: '', organization: '', description: '' });
      list.reload();
    }
  };
  return (
    <div className="card stack">
      <h2>Kendi eklediğim deneyimler</h2>
      <p className="muted small">Burada eklediğiniz deneyimler dernekler tarafından <strong>doğrulanmış sayılmaz</strong>; geçmişinizde “kendi beyanım” olarak ayrı gösterilir.</p>
      <Async state={list} empty="Henüz deneyim eklemediniz.">
        <ul>{list.data?.map((x) => (
          <li key={x.id}><strong>{x.title}</strong> — {x.organization} <span className="badge muted">Kendi beyanım</span>
            <button className="btn ghost sm" onClick={async () => { await run(() => api.del(`/me/experiences/${x.id}`)); list.reload(); }}>Sil</button></li>
        ))}</ul>
      </Async>
      <form onSubmit={add}>
        <Alert type={message?.type}>{message?.text}</Alert>
        <div className="grid cols-2">
          <Field label="Faaliyet / görev" id="xt"><input id="xt" value={form.title} onChange={set('title')} required /></Field>
          <Field label="Kurum / topluluk" id="xo"><input id="xo" value={form.organization} onChange={set('organization')} required /></Field>
        </div>
        <Field label="Açıklama" id="xd"><textarea id="xd" value={form.description} onChange={set('description')} maxLength={1000} /></Field>
        <button className="btn secondary" disabled={busy}>Deneyim ekle</button>
      </form>
    </div>
  );
}
