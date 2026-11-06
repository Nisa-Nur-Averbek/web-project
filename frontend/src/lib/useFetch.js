import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

/** GET isteği için { data, meta, loading, error, reload } döner. path null ise istek atılmaz. */
export function useFetch(path) {
  const [state, setState] = useState({ data: null, meta: null, loading: !!path, error: null });
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!path) return;
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await api.get(path);
      if (id === seq.current) setState({ data: res.data, meta: res.meta ?? null, loading: false, error: null });
    } catch (e) {
      if (id === seq.current) setState({ data: null, meta: null, loading: false, error: e.message });
    }
  }, [path]);

  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

/** Eylem çalıştırıp başarı/hata mesajı yönetir. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'ok' | 'error', text }
  const run = async (fn, successText) => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await fn();
      if (successText) setMessage({ type: 'ok', text: successText });
      return r;
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, message, run, clear: () => setMessage(null) };
}
