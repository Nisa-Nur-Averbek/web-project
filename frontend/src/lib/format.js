const dtf = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const dtfShort = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const fmtDate = (d) => (d ? dtf.format(new Date(d)) : '—');
export const fmtDateTime = (d) => (d ? dtfShort.format(new Date(d)) : '—');
/** <input type="date"> için YYYY-MM-DD */
export const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const monthLabel = (ym) => {
  const [y, m] = ym.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('tr-TR', { month: 'short', year: '2-digit' });
};

export const STATUS_LABELS = {
  PENDING: 'Beklemede', APPROVED: 'Onaylandı', REJECTED: 'Reddedildi', SUSPENDED: 'Askıda', WITHDRAWN: 'Geri çekildi',
  ACCEPTED: 'Kabul edildi', COMPLETED: 'Tamamlandı', DRAFT: 'Taslak', PUBLISHED: 'Yayında', CLOSED: 'Kapalı', CANCELLED: 'İptal',
  ACTIVE: 'Aktif', LEFT: 'Ayrıldı', OPEN: 'Açık', RESOLVED: 'Çözüldü', DISMISSED: 'Reddedildi', VERIFIED: 'Doğrulandı',
};
export const STATUS_TONE = {
  PENDING: 'warn', APPROVED: 'ok', ACCEPTED: 'ok', COMPLETED: 'ok', PUBLISHED: 'ok', ACTIVE: 'ok', VERIFIED: 'ok', RESOLVED: 'ok',
  REJECTED: 'bad', SUSPENDED: 'bad', CANCELLED: 'bad', DISMISSED: 'muted', WITHDRAWN: 'muted', CLOSED: 'muted', DRAFT: 'muted', LEFT: 'muted', OPEN: 'warn',
};
export const ROLE_LABELS = { VOLUNTEER: 'Gönüllü', ASSOCIATION_MANAGER: 'Dernek yöneticisi', SUPERADMIN: 'Superadmin' };
export const FIELD_LABELS = { phone: 'Telefon', email: 'E-posta', city: 'Şehir', profession: 'Meslek', skills: 'Yetenekler', interests: 'İlgi alanları', experiences: 'Kendi eklediğim deneyimler' };
export const PURPOSE_LABELS = { MEMBERSHIP_APPLICATION: 'Üyelik başvurusu', JOB_APPLICATION: 'İlan başvurusu' };
