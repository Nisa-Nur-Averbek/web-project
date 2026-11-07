import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFetch } from '../../lib/useFetch.js';
import { monthLabel } from '../../lib/format.js';
import { Alert, Async, StatusBadge } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export function AssociationStatusBanner({ association }) {
  if (!association) return <Alert type="info">Henüz bir dernek kaydınız yok. <Link to="/dernek-paneli/profil">Dernek kayıt başvurusu yapın</Link>.</Alert>;
  if (association.status === 'PENDING') return <Alert type="info">Dernek başvurunuz inceleniyor. Onaylanana kadar ilan yayımlayamazsınız (taslak oluşturabilirsiniz).</Alert>;
  if (association.status === 'REJECTED') return <Alert>Dernek başvurunuz reddedildi. <Link to="/dernek-paneli/profil">Bilgileri düzeltip yeniden gönderin</Link>.</Alert>;
  if (association.status === 'SUSPENDED') return <Alert>Derneğiniz askıya alındı; yeni ilan yayımlayamaz ve yeni başvuru alamazsınız.</Alert>;
  return null;
}

const Card = ({ n, label, to }) => (
  <Link to={to} className="card stat" style={{ color: 'inherit' }}><div className="n">{n}</div><div className="l">{label}</div></Link>
);
const COLORS = ['#0f766e', '#dc2626', '#9ca3af'];

export default function Overview() {
  const { user } = useAuth();
  const rep = useFetch(user.association ? '/manager/reports/overview' : null);
  const r = rep.data;
  return (
    <div className="stack">
      <div className="row between"><h1>Genel bakış</h1>{user.association && <StatusBadge status={user.association.status} />}</div>
      <AssociationStatusBanner association={user.association} />
      {user.association && (
        <Async state={rep}>
          {r && <>
            <div className="grid cols-4">
              <Card n={r.cards.activeJobs} label="Aktif ilan" to="/dernek-paneli/ilanlar" />
              <Card n={r.cards.pendingMemberships} label="Bekleyen üyelik başvurusu" to="/dernek-paneli/uyelik-basvurulari" />
              <Card n={r.cards.pendingJobApplications} label="Bekleyen ilan başvurusu" to="/dernek-paneli/ilan-basvurulari" />
              <Card n={r.cards.verifiedActivities} label="Doğrulanmış faaliyet" to="/dernek-paneli/dogrulama" />
            </div>
            <div className="card"><h2>Aylara göre ilan başvuruları</h2>
              <div className="chart-box"><ResponsiveContainer><BarChart data={r.monthlyApplications.map((m) => ({ ...m, label: monthLabel(m.month) }))}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" name="Başvuru" fill="#0f766e" radius={[4, 4, 0, 0]} />
              </BarChart></ResponsiveContainer></div></div>
            <div className="grid cols-2">
              <div className="card"><h2>İlan başına başvuru</h2>
                {r.applicationsPerJob.length === 0 ? <p className="muted">Henüz ilan yok.</p> : (
                  <div className="chart-box"><ResponsiveContainer><BarChart data={r.applicationsPerJob} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" /><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="title" width={110} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="count" name="Başvuru" fill="#d97706" radius={[0, 4, 4, 0]} />
                  </BarChart></ResponsiveContainer></div>)}
              </div>
              <div className="card"><h2>Başvuru sonuçları</h2>
                {(() => {
                  const data = [{ name: 'Kabul edilen', value: r.accepted }, { name: 'Reddedilen', value: r.rejected }, { name: 'Bekleyen', value: r.applicationsByStatus.PENDING ?? 0 }].filter((d) => d.value > 0);
                  return data.length === 0 ? <p className="muted">Henüz başvuru yok.</p> : (
                    <div className="chart-box"><ResponsiveContainer><PieChart><Pie data={data} dataKey="value" nameKey="name" outerRadius={90} label>
                      {data.map((d, i) => <Cell key={d.name} fill={COLORS[i % COLORS.length]} />)}</Pie><Legend /><Tooltip /></PieChart></ResponsiveContainer></div>);
                })()}
              </div>
            </div>
          </>}
        </Async>
      )}
    </div>
  );
}
