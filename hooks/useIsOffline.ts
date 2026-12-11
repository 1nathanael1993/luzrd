import { useEffect, useState } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { isClearlyOffline } from '@/services/reports';

/**
 * Banner de “sin red”: solo si el OS confirma que no hay internet.
 * reachable null (arranque / reinstall) no muestra aviso.
 */
export function useIsOffline(): boolean {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let mounted = true;

    const apply = (state: NetInfoState) => {
      if (mounted) setOffline(isClearlyOffline(state));
    };

    NetInfo.fetch()
      .then(apply)
      .catch(() => {
        if (mounted) setOffline(false);
      });

    const unsub = NetInfo.addEventListener(apply);

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  return offline;
}
