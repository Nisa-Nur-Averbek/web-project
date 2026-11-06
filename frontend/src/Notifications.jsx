import { Link } from 'react-router-dom';
import { useAction, useFetch } from '../lib/useFetch.js';
import { api } from '../lib/api.js';
import { fmtDateTime } from '../lib/format.js';
import { Alert, Async } from '../components/ui.jsx';

export default function Notifications() {
  const list = useFetch('/notifications');
  const { message, run } = useAction();
  const mark = async (id) => { await run(() => api.post(`/notifications/${id}/read`)); list.reload(); };
  const markAll = async () => { await run(() => api.post('/notifications/read-all')); list.reload(); };
  return (
    <div className="stack">
      <div className="row between"><h1>Bildirimler</h1>
        {list.meta?.unread > 0 && <button className="btn secondary sm" onClick={markAll}>Tümünü okundu işaretle</button>}</div>
      <Alert>{message?.type === 'error' && message.text}</Alert>
      <Async state={list} empty="Bildiriminiz bulunmuyor.">
        {list.data?.map((n) => (
          <div key={n.id} className={`card notice-item ${n.isRead ? '' : 'unread'}`} style={{ marginBottom: '.75rem' }}>
            <div className="row between">
              <strong>{n.title}</strong>
              <span className="small muted">{fmtDateTime(n.createdAt)}</span>
            </div>
            {n.body && <p style={{ margin: '.25rem 0' }}>{n.body}</p>}
            <div className="row">
              {n.link && <Link className="small" to={n.link} onClick={() => !n.isRead && mark(n.id)}>Görüntüle →</Link>}
              {!n.isRead && <button className="btn ghost sm" onClick={() => mark(n.id)}>Okundu işaretle</button>}
            </div>
          </div>
        ))}
      </Async>
    </div>
  );
}
