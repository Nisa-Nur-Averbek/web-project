import { STATUS_LABELS, STATUS_TONE } from '../lib/format.js';

export const Spinner = ({ label = 'Yükleniyor' }) => <div className="spinner" role="status" aria-label={label} />;

export const Alert = ({ type = 'error', children }) =>
  children ? <div className={`alert ${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</div> : null;

export const Empty = ({ children = 'Gösterilecek kayıt bulunamadı.' }) => <div className="empty">{children}</div>;

export const StatusBadge = ({ status }) => (
  <span className={`badge ${STATUS_TONE[status] ?? 'muted'}`}>{STATUS_LABELS[status] ?? status}</span>
);

/** Yükleniyor / hata / boş durumlarını tek yerde yönetir. */
export function Async({ state, empty, children }) {
  if (state.loading) return <Spinner />;
  if (state.error) return <Alert>{state.error}</Alert>;
  if (empty && (!state.data || (Array.isArray(state.data) && state.data.length === 0))) return <Empty>{empty}</Empty>;
  return children;
}

export function Field({ label, error, hint, children, id }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <span className="hint">{hint}</span>}
      {error && <span className="err" role="alert">{error}</span>}
    </div>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.total <= meta.pageSize) return null;
  const pages = Math.ceil(meta.total / meta.pageSize);
  return (
    <nav className="pagination" aria-label="Sayfalama">
      <button className="btn secondary sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Önceki</button>
      <span className="small muted">{meta.page} / {pages}</span>
      <button className="btn secondary sm" disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}>Sonraki</button>
    </nav>
  );
}

export const Tags = ({ items }) =>
  items?.length ? <div className="tags">{items.map((t) => <span className="tag" key={t}>{t}</span>)}</div> : null;

export function ConfirmButton({ children, message, onConfirm, ...rest }) {
  return <button {...rest} onClick={() => { if (window.confirm(message)) onConfirm(); }}>{children}</button>;
}
