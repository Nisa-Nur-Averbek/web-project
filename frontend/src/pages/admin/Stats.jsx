import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFetch } from '../../lib/useFetch.js';
import { STATUS_LABELS, monthLabel } from '../../lib/format.js';
import { Async } from '../../components/ui.jsx';

const sum = (o = {}) => Object.values(o).reduce((a, b) => a + b, 0);
const Stat = ({ n, label }) => <div className="card stat"><div className="n">{n}</div><div className="l">{label}</div></div>;
const Breakdown = ({ title, data = {} }) => (
  <div className="card"><h3>{title}</h3>
    {Object.keys(data).length === 0 ? <p className="muted small">Kayıt yok.</p> : <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>{Object.entries(data).map(([k, v]) => <li key={k}>{STATUS_LABELS[k] ?? k}: <strong>{v}</strong></li>)}</ul>}
  </div>
);

export default function Stats() {
  const s = useFetch('/admin/stats');
  const d = s.data;
  return (
    <div className="stack">
      <h1>Genel istatistikler</h1>
      <Async state={s}>
        {d && <>
          <div className="grid cols-4">
            <Stat n={sum(d.usersByRole)} label="Kullanıcı" />
            <Stat n={d.associationsByStatus.APPROVED ?? 0} label="Onaylı dernek" />
            <Stat n={d.associationsByStatus.PENDING ?? 0} label="Onay bekleyen dernek" />
            <Stat n={d.jobsByStatus.PUBLISHED ?? 0} label="Yayındaki ilan" />
            <Stat n={sum(d.jobApplicationsByStatus)} label="İlan başvurusu" />
            <Stat n={d.verifiedActivities} label="Doğrulanmış faaliyet" />
          </div>
          <div className="card"><h2>Son 12 ay</h2>
            <div className="chart-box"><ResponsiveContainer><BarChart data={d.monthly.map((m) => ({ ...m, label: monthLabel(m.month) }))}>
              <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" /><YAxis allowDecimals={false} /><Tooltip /><Legend />
              <Bar dataKey="newUsers" name="Yeni kullanıcı" fill="#0f766e" /><Bar dataKey="jobApplications" name="İlan başvurusu" fill="#d97706" />
            </BarChart></ResponsiveContainer></div></div>
          <div className="grid cols-3">
            <Breakdown title="Kullanıcı rolleri" data={{ Gönüllü: d.usersByRole.VOLUNTEER, 'Dernek yöneticisi': d.usersByRole.ASSOCIATION_MANAGER, Superadmin: d.usersByRole.SUPERADMIN }} />
            <Breakdown title="Dernekler" data={d.associationsByStatus} />
            <Breakdown title="İlanlar" data={d.jobsByStatus} />
            <Breakdown title="İlan başvuruları" data={d.jobApplicationsByStatus} />
            <Breakdown title="Üyelik başvuruları" data={d.membershipApplicationsByStatus} />
          </div>
        </>}
      </Async>
    </div>
  );
}
