import { useMemo, useState } from 'react';
import { useAction, useFetch } from '../../lib/useFetch.js';
import { api } from '../../lib/api.js';
import { FIELD_LABELS, PURPOSE_LABELS, fmtDateTime } from '../../lib/format.js';
import { Alert, Async } from '../../components/ui.jsx';

export default function Consents() {
  const consents = useFetch('/me/consents');
  const memberships = useFetch('/me/memberships');
  const apps = useFetch('/me/membership-applications');
  const [scope, setScope] = useState('ALL');
  const { busy, message, run } = useAction();

  const assocOptions = useMemo(() => {
    const map = new Map();
    [...(memberships.data ?? []), ...(apps.data ?? [])].forEach((x) => map.set(x.association.id, x.association.name));
    return [...map].map(([id, name]) => ({ id, name }));
  }, [memberships.data, apps.data]);

  const rows = consents.data?.consents ?? [];
  const explicit = (field, purpose, scopeKey) => rows.find((r) => r.field === field && r.purpose === purpose && r.scopeKey === scopeKey);
  const effective = (field, purpose) => {
    const own = explicit(field, purpose, scope);
    if (own) return { granted: own.granted, inherited: false };
    if (scope !== 'ALL') { const all = explicit(field, purpose, 'ALL'); return { granted: !!all?.granted, inherited: true }; }
    return { granted: false, inherited: false };
  };

  const toggle = async (field, purpose, granted) => {
    await run(() => api.put('/me/consents', { items: [{ field, purpose, associationId: scope === 'ALL' ? null : Number(scope), granted }] }), 'İzin güncellendi.');
    consents.reload();
  };

  const nameOf = (r) => (r.scopeKey === 'ALL' ? 'Tüm dernekler' : r.association?.name ?? `Dernek #${r.scopeKey}`);
  const shared = rows.filter((r) => r.granted);

  return (
    <div className="stack">
      <div className="card stack">
        <h1>Profil ve paylaşım izinleri</h1>
        <p>Ad ve soyadınız, başvurunuzun değerlendirilebilmesi için başvurduğunuz dernekle her zaman paylaşılır. <strong>Diğer bilgiler yalnızca aşağıda işaretlediğiniz durumlarda</strong> dernek yöneticilerine gösterilir. İzni kaldırdığınızda bilgi bir sonraki erişimden itibaren görünmez olur.</p>
        <div className="field" style={{ maxWidth: 360 }}>
          <label htmlFor="scope">İzin kapsamı</label>
          <select id="scope" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="ALL">Tüm dernekler (varsayılan)</option>
            {assocOptions.map((a) => <option key={a.id} value={a.id}>{a.name} (yalnızca bu dernek)</option>)}
          </select>
          <span className="hint">Belirli bir dernek için yaptığınız ayar, “Tüm dernekler” ayarının önüne geçer.</span>
        </div>
        <Alert type={message?.type}>{message?.text}</Alert>
        <Async state={consents}>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Bilgi</th>{consents.data?.purposes.map((p) => <th key={p}>{PURPOSE_LABELS[p]} için paylaş</th>)}</tr></thead>
              <tbody>
                {consents.data?.fields.map((f) => (
                  <tr key={f}>
                    <td>{FIELD_LABELS[f]}</td>
                    {consents.data.purposes.map((p) => {
                      const v = effective(f, p);
                      const id = `c-${f}-${p}`;
                      return (
                        <td key={p}>
                          <input id={id} type="checkbox" checked={v.granted} disabled={busy} onChange={(e) => toggle(f, p, e.target.checked)} />{' '}
                          <label htmlFor={id} className="small muted">{v.granted ? 'Paylaşılıyor' : 'Paylaşılmıyor'}{v.inherited && ' (genel ayardan)'}</label>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Async>
      </div>

      <div className="card stack">
        <h2>Şu anda paylaşılanlar</h2>
        {shared.length === 0 ? <p className="muted">Hiçbir ek bilginiz paylaşılmıyor; dernekler yalnızca adınızı ve soyadınızı görür.</p> : (
          <ul>{shared.map((r) => <li key={r.id}><strong>{FIELD_LABELS[r.field]}</strong> → {nameOf(r)} ({PURPOSE_LABELS[r.purpose]})</li>)}</ul>
        )}
        <details>
          <summary>İzin değişikliği geçmişi</summary>
          <ul className="small">{(consents.data?.history ?? []).map((h) => <li key={h.id}>{fmtDateTime(h.createdAt)} — {FIELD_LABELS[h.field]} / {PURPOSE_LABELS[h.purpose]} / {h.scopeKey === 'ALL' ? 'tüm dernekler' : `dernek #${h.scopeKey}`}: {h.granted ? 'izin verildi' : 'izin kaldırıldı'}</li>)}</ul>
        </details>
      </div>
    </div>
  );
}
