import { useEffect, useState, useCallback } from 'react';
import api from './api';
import { apiError } from './activityApi';

// Small paginated-list fetcher shared by the Faculty and HOD screens.
export const useList = (path, params = {}, listKey = 'activities') => {
  const [state, setState] = useState({ loading: true, error: '', rows: [], totalCount: 0, totalPages: 1 });
  const key = JSON.stringify(params);
  const load = useCallback(async () => {
    try {
      const res = await api.get(path, { params });
      setState({ loading: false, error: '', rows: res.data[listKey] || [], totalCount: res.data.totalCount ?? (res.data[listKey] || []).length, totalPages: res.data.totalPages || 1 });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: apiError(e, 'Could not load the list.') }));
    }
  }, [path, key]);
  useEffect(() => { setState((s) => ({ ...s, loading: true })); load(); }, [load]);
  return { ...state, reload: load };
};

export const useDebounced = (value, ms = 350) => {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
};
