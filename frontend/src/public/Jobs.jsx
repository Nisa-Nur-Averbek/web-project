import { useSearchParams } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch.js';
import { qs } from '../../lib/api.js';
import { Async, Pagination } from '../../components/ui.jsx';
import { JobCard } from '../../components/Cards.jsx';
import FilterBar from '../../components/FilterBar.jsx';

export default function Jobs() {
  const [sp, setSp] = useSearchParams();
  const cats = useFetch('/categories');
  const query = qs({ q: sp.get('q'), categoryId: sp.get('categoryId'), city: sp.get('city'), from: sp.get('from'), to: sp.get('to'), includeClosed: sp.get('includeClosed'), page: sp.get('page') });
  const list = useFetch(`/jobs${query}`);
  return (
    <div className="stack">
      <h1>Gönüllülük ilanları</h1>
      <FilterBar fields={[
        { name: 'q', label: 'Anahtar kelime' },
        { name: 'categoryId', label: 'Kategori', options: (cats.data ?? []).map((c) => ({ value: c.id, label: c.name })) },
        { name: 'city', label: 'Şehir / konum' },
        { name: 'from', label: 'Başlangıç (en erken)', type: 'date' },
        { name: 'to', label: 'Başlangıç (en geç)', type: 'date' },
        { name: 'includeClosed', label: 'Durum', options: [{ value: 'true', label: 'Kapananlar dahil' }] },
      ]} />
      <Async state={list} empty="Aramanıza uyan ilan bulunamadı.">
        <div className="grid cols-3">{list.data?.map((j) => <JobCard key={j.id} job={j} />)}</div>
        <Pagination meta={list.meta} onPage={(p) => { const n = new URLSearchParams(sp); n.set('page', p); setSp(n); }} />
      </Async>
    </div>
  );
}
