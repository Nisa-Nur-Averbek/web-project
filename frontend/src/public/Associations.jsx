import { useSearchParams } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch.js';
import { qs } from '../../lib/api.js';
import { Async, Pagination } from '../../components/ui.jsx';
import { AssociationCard } from '../../components/Cards.jsx';
import FilterBar from '../../components/FilterBar.jsx';

export default function Associations() {
  const [sp, setSp] = useSearchParams();
  const cats = useFetch('/categories');
  const query = qs({ q: sp.get('q'), categoryId: sp.get('categoryId'), city: sp.get('city'), page: sp.get('page') });
  const list = useFetch(`/associations${query}`);
  return (
    <div className="stack">
      <h1>Dernekler</h1>
      <FilterBar fields={[
        { name: 'q', label: 'Dernek adı', placeholder: 'Ara…' },
        { name: 'categoryId', label: 'Kategori', options: (cats.data ?? []).map((c) => ({ value: c.id, label: c.name })) },
        { name: 'city', label: 'Şehir' },
      ]} />
      <Async state={list} empty="Aramanıza uyan dernek bulunamadı.">
        <div className="grid cols-3">{list.data?.map((a) => <AssociationCard key={a.id} a={a} />)}</div>
        <Pagination meta={list.meta} onPage={(p) => { const n = new URLSearchParams(sp); n.set('page', p); setSp(n); }} />
      </Async>
    </div>
  );
}
