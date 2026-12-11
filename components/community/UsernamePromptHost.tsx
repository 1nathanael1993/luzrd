import React, { useEffect, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { UsernameModal } from '@/components/community/UsernameModal';
import { PointCelebrationModal } from '@/components/community/PointCelebrationModal';
import {
  getMyCommunityProfile,
  setCommunityUsername,
  type CommunityProfile,
} from '@/services/community';
import { OPEN_USERNAME_MODAL_EVENT } from '@/services/nicknamePrompt';

/**
 * Modal de apodo global: el mapa, el ranking o el chat pueden pedirlo.
 * No exige Google.
 */
export function UsernamePromptHost() {
  const [visible, setVisible] = useState(false);
  const [profile, setProfile] = useState<CommunityProfile | null>(null);
  const [celebration, setCelebration] = useState<{
    points: number;
    total: number;
  } | null>(null);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(OPEN_USERNAME_MODAL_EVENT, () => {
      void getMyCommunityProfile().then((p) => {
        setProfile(p.ok ? p : null);
        setVisible(true);
      });
    });
    return () => sub.remove();
  }, []);

  return (
    <>
      <UsernameModal
        visible={visible}
        currentUsername={
          profile?.ok && profile.has_username ? profile.username : undefined
        }
        canChange={profile?.ok ? profile.can_change_username !== false : true}
        nextChangeAt={profile?.ok ? profile.next_change_at : null}
        onClose={() => setVisible(false)}
        onSave={async (name) => {
          const res = await setCommunityUsername(name);
          if (res.ok && res.points_awarded && res.points_awarded > 0) {
            setCelebration({
              points: res.points_awarded,
              total: res.new_trust_score ?? 55,
            });
          }
          return res;
        }}
      />
      {celebration ? (
        <PointCelebrationModal
          visible
          title="¡Apodo listo!"
          points={celebration.points}
          totalPoints={celebration.total}
          message="Así te van a ver en el ranking y en el chat. Ya no sales como Vecino #…."
          onClose={() => setCelebration(null)}
        />
      ) : null}
    </>
  );
}
