import { Link } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch.js';
import { Async } from '../../components/ui.jsx';
import { AssociationCard, JobCard } from '../../components/Cards.jsx';
import { useAuth, homeFor } from '../../context/AuthContext.jsx';

export default function Home() {
  const { user } = useAuth();
  const jobs = useFetch('/jobs?pageSize=3');
  const assocs = useFetch('/associations?pageSize=3');
  return (
    <>
      <section className="hero" style={{ margin: '-2rem 0 2rem', borderRadius: 28 }}>
        <div className="container">
          <h1>Gönüllülüğün adresi: dernekler ve gönüllüler burada buluşur.</h1>
          <p>Size uygun gönüllülük ilanlarını keşfedin, derneklere üye olun, başvurularınızı tek yerden takip edin ve katılımınızı dernek onayıyla belgeleyin.</p>
          <div className="row">
            <Link className="btn secondary" to="/ilanlar">İlanları keşfet</Link>
            {user ? <Link className="btn" style={{ background: '#134e4a' }} to={homeFor(user)}>Panelime git</Link>
              : <Link className="btn" style={{ background: '#134e4a' }} to="/kayit">Ücretsiz kayıt ol</Link>}
          </div>
        </div>
      </section>

      <section className="stack">
        <div className="row between"><h2>Yaklaşan gönüllülük ilanları</h2><Link to="/ilanlar">Tümünü gör →</Link></div>
        <Async state={jobs} empty="Şu anda açık ilan bulunmuyor.">
          <div className="grid cols-3">{jobs.data?.map((j) => <JobCard key={j.id} job={j} />)}</div>
        </Async>

        <div className="row between" style={{ marginTop: '2.5rem' }}><h2>Dernekler</h2><Link to="/dernekler">Tümünü gör →</Link></div>
        <Async state={assocs} empty="Henüz onaylı dernek bulunmuyor.">
          <div className="grid cols-3">{assocs.data?.map((a) => <AssociationCard key={a.id} a={a} />)}</div>
        </Async>

        <div className="card" style={{ marginTop: '2.5rem' }}>
          <h2>Nasıl çalışır?</h2>
          <ol>
            <li><strong>Kayıt olun</strong> ve profilinizi oluşturun; hangi bilgilerinizin kimlerle paylaşılacağına siz karar verin.</li>
            <li><strong>Derneğe katılın:</strong> ilgilendiğiniz derneğe üyelik başvurusu yapın.</li>
            <li><strong>İlanlara başvurun:</strong> üyesi olduğunuz derneklerin açık ilanlarına başvurun.</li>
            <li><strong>Katılımınızı belgeleyin:</strong> dernek faaliyetinizi doğrular, geçmişinizde ayrıca görünür.</li>
          </ol>
          <p className="muted small" style={{ margin: 0 }}>Dernek temsilcisi misiniz? <Link to="/kayit">Dernek yöneticisi olarak kayıt olun</Link> ve derneğinizi onaya gönderin.</p>
        </div>
      </section>
    </>
  );
}
