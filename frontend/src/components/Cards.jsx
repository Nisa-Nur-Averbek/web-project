import { Link } from 'react-router-dom';
import { assetUrl } from '../lib/api.js';
import { fmtDate } from '../lib/format.js';

export function AssociationCard({ a }) {
  const cover = assetUrl(a.coverUrl);
  return (
    <Link to={`/dernekler/${a.id}`} className="card card-link">
      <div className="card-cover" style={cover ? { backgroundImage: `url(${cover})` } : undefined} />
      <div className="card-body">
        {a.logoUrl ? <img className="avatar" src={assetUrl(a.logoUrl)} alt="" /> : <div className="avatar" aria-hidden="true">{a.name[0]}</div>}
        <h3 style={{ marginTop: '.5rem' }}>{a.name}</h3>
        <p className="muted small">{a.category?.name} · {a.city}</p>
        <p className="small" style={{ margin: 0 }}>{a.description.length > 110 ? `${a.description.slice(0, 110)}…` : a.description}</p>
      </div>
    </Link>
  );
}

export function JobCard({ job, onFavorite }) {
  return (
    <div className="card stack" style={{ display: 'flex', flexDirection: 'column' }}>
      <div>
        <Link to={`/ilanlar/${job.id}`}><h3 style={{ marginBottom: '.2rem' }}>{job.title}</h3></Link>
        <p className="muted small" style={{ margin: 0 }}>
          <Link to={`/dernekler/${job.association?.id}`}>{job.association?.name}</Link> · {job.city}
        </p>
      </div>
      <div className="row small muted">
        <span>📅 {fmtDate(job.startDate)}</span>
        <span>Son başvuru: {fmtDate(job.applicationDeadline)}</span>
      </div>
      <div className="row between" style={{ marginTop: 'auto' }}>
        <span className="small">{job.acceptedCount}/{job.quota} kontenjan{!job.isOpen && <> · <strong>Başvuruya kapalı</strong></>}</span>
        {onFavorite && <button className="btn secondary sm" onClick={() => onFavorite(job)} aria-label={`${job.title} favorilerden kaldır`}>Favoriden kaldır</button>}
      </div>
    </div>
  );
}
