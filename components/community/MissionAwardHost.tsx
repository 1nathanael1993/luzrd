import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { PointCelebrationModal } from '@/components/community/PointCelebrationModal';
import {
  MISSION_AWARDED_EVENT,
  missionCopy,
  notifyRecentMissionAward,
  type MissionAward,
} from '@/services/missionAwards';

/**
 * Modal global: cualquier premio de misión se ve aquí, no solo en Ranking.
 * Los premios que llegan mientras uno está abierto se encolan.
 */
export function MissionAwardHost() {
  const [queue, setQueue] = useState<MissionAward[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      MISSION_AWARDED_EVENT,
      (next: MissionAward) => {
        if (!next?.id || seenIdsRef.current.has(next.id)) return;
        seenIdsRef.current.add(next.id);
        setQueue((q) => [...q, next]);
      },
    );
    return () => sub.remove();
  }, []);

  const award = queue[0] ?? null;

  const handleClose = useCallback(() => {
    const closed = queue[0];
    setQueue((q) => q.slice(1));
    if (closed && (closed.pending ?? 0) > 0 && queue.length <= 1) {
      setTimeout(() => void notifyRecentMissionAward(), 450);
    }
  }, [queue]);

  if (!award) return null;

  const copy = missionCopy(award.mission_key, award.points);

  return (
    <PointCelebrationModal
      key={award.id}
      visible
      title={copy.title}
      points={award.points}
      totalPoints={award.new_trust_score}
      message={copy.message}
      onClose={handleClose}
    />
  );
}
