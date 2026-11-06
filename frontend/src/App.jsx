import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import DashboardLayout from './components/DashboardLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Notifications from './pages/Notifications.jsx';
import Home from './pages/public/Home.jsx';
import Associations from './pages/public/Associations.jsx';
import AssociationDetail from './pages/public/AssociationDetail.jsx';
import Jobs from './pages/public/Jobs.jsx';
import JobDetail from './pages/public/JobDetail.jsx';
import { Login, Register, ForgotPassword } from './pages/public/Auth.jsx';
import { About, Contact, NotFound } from './pages/public/Static.jsx';
import Profile, { Experiences } from './pages/volunteer/Profile.jsx';
import Consents from './pages/volunteer/Consents.jsx';
import { Favorites, History, JobApplications, MembershipApplications, Memberships } from './pages/volunteer/Lists.jsx';
import Overview from './pages/manager/Overview.jsx';
import AssociationProfile from './pages/manager/AssociationProfile.jsx';
import { JobForm, JobList } from './pages/manager/Jobs.jsx';
import { JobRequests, Members, MembershipRequests, VerifyParticipation } from './pages/manager/Applicants.jsx';
import Stats from './pages/admin/Stats.jsx';
import AdminAssociations from './pages/admin/Associations.jsx';
import { AdminJobs, AuditLog, Categories, Reports, Users } from './pages/admin/Manage.jsx';

const volunteerLinks = [
  { to: '/panel/profil', label: 'Profilim' }, { to: '/panel/izinler', label: 'Profil ve paylaşım izinleri' },
  { to: '/panel/favoriler', label: 'Favorilerim' }, { to: '/panel/uyelik-basvurularim', label: 'Üyelik başvurularım' },
  { to: '/panel/uyeliklerim', label: 'Üyeliklerim' }, { to: '/panel/ilan-basvurularim', label: 'İlan başvurularım' },
  { to: '/panel/gecmis', label: 'Gönüllülük geçmişim' }, { to: '/panel/bildirimler', label: 'Bildirimler' },
];
const managerLinks = [
  { to: '/dernek-paneli', label: 'Genel bakış', end: true }, { to: '/dernek-paneli/profil', label: 'Dernek profili' },
  { to: '/dernek-paneli/ilanlar', label: 'İlanlar' }, { to: '/dernek-paneli/ilan-basvurulari', label: 'İlan başvuruları' },
  { to: '/dernek-paneli/uyelik-basvurulari', label: 'Üyelik başvuruları' }, { to: '/dernek-paneli/uyeler', label: 'Aktif üyeler' },
  { to: '/dernek-paneli/dogrulama', label: 'Faaliyet doğrulama' }, { to: '/dernek-paneli/bildirimler', label: 'Bildirimler' },
];
const adminLinks = [
  { to: '/yonetim', label: 'Genel istatistikler', end: true }, { to: '/yonetim/dernek-basvurulari', label: 'Dernek başvuruları' },
  { to: '/yonetim/dernekler', label: 'Dernek yönetimi' }, { to: '/yonetim/kullanicilar', label: 'Kullanıcılar' },
  { to: '/yonetim/ilanlar', label: 'İlan denetimi' }, { to: '/yonetim/kategoriler', label: 'Kategoriler' },
  { to: '/yonetim/bildirilenler', label: 'Bildirilen içerikler' }, { to: '/yonetim/islem-gecmisi', label: 'İşlem geçmişi' },
  { to: '/yonetim/bildirimler', label: 'Bildirimler' },
];

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="dernekler" element={<Associations />} />
        <Route path="dernekler/:id" element={<AssociationDetail />} />
        <Route path="ilanlar" element={<Jobs />} />
        <Route path="ilanlar/:id" element={<JobDetail />} />
        <Route path="giris" element={<Login />} />
        <Route path="kayit" element={<Register />} />
        <Route path="sifremi-unuttum" element={<ForgotPassword />} />
        <Route path="hakkinda" element={<About />} />
        <Route path="iletisim" element={<Contact />} />

        <Route element={<ProtectedRoute role="VOLUNTEER" />}>
          <Route path="panel" element={<DashboardLayout title="Gönüllü paneli" links={volunteerLinks} />}>
            <Route path="profil" element={<><Profile /><div style={{ marginTop: '1rem' }}><Experiences /></div></>} />
            <Route path="izinler" element={<Consents />} />
            <Route path="favoriler" element={<Favorites />} />
            <Route path="uyelik-basvurularim" element={<MembershipApplications />} />
            <Route path="uyeliklerim" element={<Memberships />} />
            <Route path="ilan-basvurularim" element={<JobApplications />} />
            <Route path="gecmis" element={<History />} />
            <Route path="bildirimler" element={<Notifications />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute role="ASSOCIATION_MANAGER" />}>
          <Route path="dernek-paneli" element={<DashboardLayout title="Dernek paneli" links={managerLinks} />}>
            <Route index element={<Overview />} />
            <Route path="profil" element={<AssociationProfile />} />
            <Route path="ilanlar" element={<JobList />} />
            <Route path="ilanlar/yeni" element={<JobForm />} />
            <Route path="ilanlar/:id/duzenle" element={<JobForm />} />
            <Route path="ilan-basvurulari" element={<JobRequests />} />
            <Route path="uyelik-basvurulari" element={<MembershipRequests />} />
            <Route path="uyeler" element={<Members />} />
            <Route path="dogrulama" element={<VerifyParticipation />} />
            <Route path="bildirimler" element={<Notifications />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute role="SUPERADMIN" />}>
          <Route path="yonetim" element={<DashboardLayout title="Yönetim paneli" links={adminLinks} />}>
            <Route index element={<Stats />} />
            <Route path="dernek-basvurulari" element={<AdminAssociations key="apps" initialStatus="PENDING" title="Dernek başvuruları" />} />
            <Route path="dernekler" element={<AdminAssociations key="all" initialStatus="" title="Dernek yönetimi" />} />
            <Route path="kullanicilar" element={<Users />} />
            <Route path="ilanlar" element={<AdminJobs />} />
            <Route path="kategoriler" element={<Categories />} />
            <Route path="bildirilenler" element={<Reports />} />
            <Route path="islem-gecmisi" element={<AuditLog />} />
            <Route path="bildirimler" element={<Notifications />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
