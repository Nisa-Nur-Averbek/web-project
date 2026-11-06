import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';
import { fieldErrors } from '../../lib/api.js';
import { Alert, Field } from '../../components/ui.jsx';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const user = await login(form.email, form.password);
      navigate(location.state?.from ?? homeFor(user), { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <div className="card" style={{ maxWidth: 440, margin: '0 auto' }}>
      <h1>Giriş yap</h1>
      <form onSubmit={submit} noValidate>
        <Alert>{error}</Alert>
        <Field label="E-posta" id="email"><input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required /></Field>
        <Field label="Parola" id="password"><input id="password" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} required /></Field>
        <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'Giriş yapılıyor…' : 'Giriş yap'}</button>
      </form>
      <p className="small" style={{ marginTop: '1rem' }}><Link to="/sifremi-unuttum">Şifremi unuttum</Link> · Hesabınız yok mu? <Link to="/kayit">Kayıt olun</Link></p>
    </div>
  );
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', role: 'VOLUNTEER' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setErrors({});
    try {
      const user = await register(form);
      navigate(user.role === 'ASSOCIATION_MANAGER' ? '/dernek-paneli/profil' : '/panel/profil', { replace: true });
    } catch (err) { setErrors(fieldErrors(err)); setError(err.message); } finally { setBusy(false); }
  };
  const bad = (k) => !!errors[k];
  return (
    <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
      <h1>Kayıt ol</h1>
      <form onSubmit={submit} noValidate>
        <Alert>{error}</Alert>
        <fieldset className="choices">
          <legend>Hesap türü</legend>
          <div className="choice-list">
            <label className="choice"><input type="radio" name="role" checked={form.role === 'VOLUNTEER'} onChange={() => setForm({ ...form, role: 'VOLUNTEER' })} /> Gönüllü olmak istiyorum</label>
            <label className="choice"><input type="radio" name="role" checked={form.role === 'ASSOCIATION_MANAGER'} onChange={() => setForm({ ...form, role: 'ASSOCIATION_MANAGER' })} /> Bir derneği temsil ediyorum</label>
          </div>
        </fieldset>
        <div className="grid cols-2">
          <Field label="Ad" id="firstName" error={errors.firstName}><input id="firstName" aria-invalid={bad('firstName')} value={form.firstName} onChange={set('firstName')} required /></Field>
          <Field label="Soyad" id="lastName" error={errors.lastName}><input id="lastName" aria-invalid={bad('lastName')} value={form.lastName} onChange={set('lastName')} required /></Field>
        </div>
        <Field label="E-posta" id="email" error={errors.email}><input id="email" type="email" autoComplete="email" aria-invalid={bad('email')} value={form.email} onChange={set('email')} required /></Field>
        <Field label="Parola" id="password" error={errors.password} hint="En az 8 karakter, en az bir harf ve bir rakam."><input id="password" type="password" autoComplete="new-password" aria-invalid={bad('password')} value={form.password} onChange={set('password')} required /></Field>
        <button className="btn" style={{ width: '100%' }} disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kayıt ol'}</button>
      </form>
      <p className="small" style={{ marginTop: '1rem' }}>Zaten hesabınız var mı? <Link to="/giris">Giriş yapın</Link></p>
    </div>
  );
}

export function ForgotPassword() {
  return (
    <div className="card stack" style={{ maxWidth: 560, margin: '0 auto' }}>
      <h1>Şifremi unuttum</h1>
      <Alert type="info">Bu sürümde otomatik e-posta ile şifre sıfırlama bulunmuyor.</Alert>
      <p>Harici bir e-posta servisi yapılandırılmadığı için sahte bir "sıfırlama e-postası gönderildi" mesajı göstermiyoruz. Şifrenizi unuttuysanız lütfen <Link to="/iletisim">destek sayfasındaki</Link> yönergeleri izleyerek platform yöneticisiyle iletişime geçin.</p>
      <Link className="btn secondary" to="/giris">Girişe dön</Link>
    </div>
  );
}
