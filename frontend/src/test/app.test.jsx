import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import { StatusBadge } from '../components/ui.jsx';
import { NotFound } from '../pages/public/Static.jsx';
import { fmtDate } from '../lib/format.js';

let mockAuth = { user: null, loading: false };
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => mockAuth, homeFor: (u) => (u?.role === 'SUPERADMIN' ? '/yonetim' : '/panel/profil') }));

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/giris" element={<div>Giriş sayfası</div>} />
      <Route path="/panel/profil" element={<div>Gönüllü paneli</div>} />
      <Route element={<ProtectedRoute role="SUPERADMIN" />}><Route path="/yonetim" element={<div>Yönetim paneli</div>} /></Route>
    </Routes>
  </MemoryRouter>,
);

describe('ProtectedRoute', () => {
  it('oturumsuz kullanıcıyı girişe yönlendirir', () => { mockAuth = { user: null, loading: false }; renderAt('/yonetim'); expect(screen.getByText('Giriş sayfası')).toBeInTheDocument(); });
  it('yanlış rolü kendi paneline yönlendirir', () => { mockAuth = { user: { role: 'VOLUNTEER' }, loading: false }; renderAt('/yonetim'); expect(screen.getByText('Gönüllü paneli')).toBeInTheDocument(); });
  it('doğru rol sayfayı görür', () => { mockAuth = { user: { role: 'SUPERADMIN' }, loading: false }; renderAt('/yonetim'); expect(screen.getByText('Yönetim paneli')).toBeInTheDocument(); });
});
describe('Bileşenler', () => {
  it('durum rozeti Türkçe etiket gösterir', () => { render(<StatusBadge status="PENDING" />); expect(screen.getByText('Beklemede')).toBeInTheDocument(); });
  it('404 sayfası ana sayfa bağlantısı içerir', () => { render(<MemoryRouter><NotFound /></MemoryRouter>); expect(screen.getByRole('link', { name: /ana sayfaya dön/i })).toBeInTheDocument(); });
  it('tarih biçimlendirme boş değerde tire döner', () => { expect(fmtDate(null)).toBe('—'); });
});
