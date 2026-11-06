import { NavLink, Outlet } from 'react-router-dom';
import { useFetch } from '../lib/useFetch.js';

/** Rol panelleri için ortak yan menü. Okunmamış bildirim sayısı gösterilir. */
export default function DashboardLayout({ title, links }) {
  const { data, meta } = useFetch('/notifications?unread=true');
  const unread = meta?.unread ?? (data ? data.length : 0);
  return (
    <div className="dash">
      <nav className="sidebar" aria-label={title}>
        <h2>{title}</h2>
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end}>
            <span>{l.label}</span>
            {l.to.endsWith('bildirimler') && unread > 0 && <span className="count" aria-label={`${unread} okunmamış`}>{unread}</span>}
          </NavLink>
        ))}
      </nav>
      <section aria-live="polite"><Outlet /></section>
    </div>
  );
}
