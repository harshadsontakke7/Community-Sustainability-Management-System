import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { listWasteRequests } from '../../lib/wasteService';

export default function useWasteRequests() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      setRows(await listWasteRequests());
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { rows, loading, reload };
}
