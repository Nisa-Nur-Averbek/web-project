import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);

  return (
    <>
      <a href="#icerik" className="sr-only">İçeriğe geç</a>
      <header className="site-header">
        <div className="container inner">
          <Link to="/" className="brand" onClick={close}>🤝 GönüllüNet</Link>
          <button className="btn secondary sm menu-toggle" aria-expanded={open} aria-controls="ana-menu" onClick={() => setOpen(!open)}>
            {open ? 'Kapat' : 'Menü'}
          </button>
          <nav id="ana-menu" className={`nav ${open ? 'open' : ''}`} aria-label="Ana menü" onClick={close}>
            <NavLink to="/dernekler">Dernekler</NavLink>
            <NavLink to="/ilanlar">İlanlar</NavLink>
            <NavLink to="/hakkinda">Hakkında</NavLink>
            <NavLink to="/iletisim">İletişim</NavLink>
            {user ? (
              <>
                <Link className="btn secondary sm" to={homeFor(user)}>Panelim</Link>
                <button className="btn ghost sm" onClick={async () => { await logout(); navigate('/'); }}>Çıkış</button>
              </>
            ) : (
              <>
                <Link className="btn secondary sm" to="/giris">Giriş yap</Link>
                <Link className="btn sm" to="/kayit">Kayıt ol</Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="icerik" className="page"><div className="container"><Outlet /></div></main>
      <footer className="site-footer">
        <div className="container row between">
          <span>© {new Date().getFullYear()} GönüllüNet · Üniversite Web Programlama dersi projesi</span>
          <span><Link to="/hakkinda">Hakkında</Link> · <Link to="/iletisim">Destek</Link></span>
        </div>
      </footer>
    </>
  );
}
