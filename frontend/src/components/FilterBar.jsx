import { useSearchParams } from 'react-router-dom';

/** URL parametreleriyle çalışan filtre çubuğu (paylaşılabilir ve yenilemeye dayanıklı). */
export default function FilterBar({ fields }) {
  const [sp, setSp] = useSearchParams();
  const submit = (e) => {
    e.preventDefault();
    const next = new URLSearchParams();
    const fd = new FormData(e.currentTarget);
    for (const [k, v] of fd.entries()) if (v) next.set(k, v);
    setSp(next);
  };
  return (
    <form className="filters card flat" onSubmit={submit} role="search" key={sp.toString()}>
      {fields.map((f) => (
        <div className="field" key={f.name}>
          <label htmlFor={`f-${f.name}`}>{f.label}</label>
          {f.options ? (
            <select id={`f-${f.name}`} name={f.name} defaultValue={sp.get(f.name) ?? ''}>
              <option value="">Tümü</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <input id={`f-${f.name}`} name={f.name} type={f.type ?? 'text'} defaultValue={sp.get(f.name) ?? ''} placeholder={f.placeholder} />
          )}
        </div>
      ))}
      <div className="row">
        <button className="btn" type="submit">Ara</button>
        {sp.toString() && <button type="button" className="btn ghost" onClick={() => setSp(new URLSearchParams())}>Temizle</button>}
      </div>
    </form>
  );
}
