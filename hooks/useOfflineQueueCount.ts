import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';
import { useIsOffline } from '@/hooks/useIsOffline';
import {
  QUEUE_SAVED_BADGE,
  QUEUE_SENDING_BADGE,
} from '@/constants/OfflineMessages';
import {
  OFFLINE_QUEUE_READY_EVENT,
  OFFLINE_QUEUE_SYNC_SETTLED_EVENT,
  isOfflineQueuePrepared,
  isOfflineQueueSyncSettled,
} from '@/services/offlineQueue';

const OFFLINE_QUEUE_KEY = 'luzrd_offline_reports';

/**
 * Hook para monitorear cuántos reportes están esperando envío.
 */
export function useOfflineQueueCount() {
  const [count, setCount] = useState(0);

  const updateCount = async () => {
    try {
      const queueJson = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
      const queue = queueJson ? JSON.parse(queueJson) : [];
      setCount(Array.isArray(queue) ? queue.length : 0);
    } catch {
      setCount(0);
    }
  };

  useEffect(() => {
    updateCount();

    const sub = DeviceEventEmitter.addListener('offline_queue_changed', updateCount);
    const interval = setInterval(updateCount, 5000);

    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, []);

  return count;
}

export type OfflineQueueBadge = {
  visible: boolean;
  label: string;
  tone: 'sending' | 'saved';
};

/**
 * Badge del mapa: no se muestra hasta intentar enviar.
 * Con red → “Enviando…”. Sin red → “Guardado”. Nunca parece un error.
 */
export function useOfflineQueueBadge(): OfflineQueueBadge {
  const count = useOfflineQueueCount();
  const isOffline = useIsOffline();
  const [prepared, setPrepared] = useState(isOfflineQueuePrepared());
  const [syncSettled, setSyncSettled] = useState(isOfflineQueueSyncSettled());

  useEffect(() => {
    const readySub = DeviceEventEmitter.addListener(OFFLINE_QUEUE_READY_EVENT, () => {
      setPrepared(true);
    });
    const settledSub = DeviceEventEmitter.addListener(
      OFFLINE_QUEUE_SYNC_SETTLED_EVENT,
      () => {
        setSyncSettled(true);
      },
    );
    return () => {
      readySub.remove();
      settledSub.remove();
    };
  }, []);

  if (count <= 0 || !prepared) {
    return { visible: false, label: '', tone: 'sending' };
  }

  // Con red, ocultar hasta el primer intento (reinstall / backup no muestra “pendiente”).
  if (!isOffline && !syncSettled) {
    return { visible: false, label: '', tone: 'sending' };
  }

  return {
    visible: true,
    tone: isOffline ? 'saved' : 'sending',
    label: isOffline ? QUEUE_SAVED_BADGE : QUEUE_SENDING_BADGE,
  };
}
