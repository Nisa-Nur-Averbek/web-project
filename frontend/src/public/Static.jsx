import { Link } from 'react-router-dom';

export function About() {
  return (
    <div className="card stack" style={{ maxWidth: 780, margin: '0 auto' }}>
      <h1>Hakkında</h1>
      <p>GönüllüNet, gönüllü olmak isteyen kişiler ile gönüllülük faaliyetleri düzenleyen dernekleri aynı platformda buluşturur. Dernekler tanıtım sayfası oluşturur, ilan yayımlar ve başvuruları yönetir; gönüllüler ise dernekleri keşfeder, üye olur, ilanlara başvurur ve katılımını dernek onayıyla belgeler.</p>
      <h2>Kişisel veriler</h2>
      <p>Telefon ve e-posta gibi bilgileriniz varsayılan olarak hiçbir dernekle paylaşılmaz. Hangi bilginin hangi dernekle, hangi amaçla paylaşılacağını profil izinleri sayfasından siz belirlersiniz ve istediğiniz zaman geri çekebilirsiniz.</p>
      <p className="muted small">Bu platform bir üniversite dersi kapsamında geliştirilmiştir. Gerçek kullanıma geçilmeden önce KVKK kapsamındaki yükümlülüklerin (aydınlatma metni, açık rıza, veri saklama süreleri vb.) ayrıca hukuki olarak değerlendirilmesi gerekir.</p>
    </div>
  );
}

export function Contact() {
  return (
    <div className="card stack" style={{ maxWidth: 780, margin: '0 auto' }}>
      <h1>İletişim ve destek</h1>
      <p>Sorularınız, hata bildirimleriniz veya hesabınızla ilgili talepleriniz için proje ekibine ulaşabilirsiniz.</p>
      <p className="muted small">İletişim e-posta adresi ve sosyal medya bağlantıları ekip tarafından yayına almadan önce bu sayfaya eklenmelidir. (Bu bilgi README'deki teslim kontrol listesinde yer alır.)</p>
      <p>Bir ilanı veya dernek sayfasını uygunsuz buluyorsanız, ilgili sayfadaki <strong>“Uygunsuz içerik bildir”</strong> bağlantısını kullanabilirsiniz.</p>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="empty">
      <h1>404</h1>
      <p>Aradığınız sayfa bulunamadı.</p>
      <Link className="btn" to="/">Ana sayfaya dön</Link>
    </div>
  );
}
