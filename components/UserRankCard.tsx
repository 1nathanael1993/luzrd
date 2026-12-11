import { LuzRD } from "@/constants/Colors";
import {
  TRUST_HOW_IT_WORKS,
  getNextTrustRank,
  getTrustRank,
  getVoteWeightLabel,
} from "@/constants/TrustRanks";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { prefetchRanking } from "@/lib/tabPrefetch";

export function UserRankCard({
  score,
  loading,
}: {
  score: number | null;
  loading: boolean;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    void prefetchRanking();
  }, []);

  const currentScore = score ?? 50;
  const currentRank = getTrustRank(currentScore);
  const nextRank = getNextTrustRank(currentScore);

  let progress = 100;
  let pointsLeft = 0;
  if (nextRank) {
    const range = nextRank.min - currentRank.min;
    const currentInRange = currentScore - currentRank.min;
    progress = Math.max(8, Math.min(100, (currentInRange / range) * 100));
    pointsLeft = Math.max(0, nextRank.min - currentScore);
  }

  return (
    <View style={[styles.rankCard, { borderColor: `${currentRank.color}60` }]}>
      {loading && (
        <View style={styles.cardLoadingOverlay}>
          <ActivityIndicator size="small" color={currentRank.color} />
        </View>
      )}

      <View style={styles.rankTop}>
        <View style={styles.rankLeft}>
          <View
            style={[styles.rankIconCircle, { backgroundColor: currentRank.bg }]}
          >
            <Ionicons name={currentRank.icon} size={32} color="#FFFFFF" />
          </View>
        </View>
        <View style={styles.rankRight}>
          <Text style={[styles.rankName, { color: currentRank.color }]}>
            {currentRank.name.toUpperCase()}
          </Text>
          <Text style={styles.rankScore}>
            Puntos de Confianza: {currentScore}
          </Text>
          <Text style={styles.weightLabel}>
            {getVoteWeightLabel(currentScore)}
          </Text>

          {nextRank && (
            <>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressBar,
                    {
                      width: `${progress}%`,
                      backgroundColor: currentRank.color,
                    },
                  ]}
                />
              </View>
              <Text style={styles.rankHelpText}>
                Faltan{" "}
                <Text style={{ color: currentRank.color, fontWeight: "900" }}>
                  {pointsLeft}
                </Text>{" "}
                pts para {nextRank.name}
              </Text>
            </>
          )}
          {!nextRank && (
            <Text style={styles.rankHelpText}>Nivel más alto</Text>
          )}
        </View>
      </View>

      <Text style={styles.blurb}>{currentRank.blurb}</Text>

      <Pressable
        onPress={() => router.push('/ranking')}
        style={({ pressed }) => [
          styles.rankingButton,
          pressed && { opacity: 0.85 },
        ]}
      >
        <Ionicons name="trophy" size={18} color="#f59e0b" style={{ marginRight: 8 }} />
        <Text style={styles.rankingButtonText}>Ver Ranking completo de Vecinos (Top 25)</Text>
        <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
      </Pressable>

      <Pressable
        onPress={() => setExpanded((v) => !v)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.howToggle,
          pressed && { opacity: 0.85 },
        ]}
      >
        <Ionicons
          name={expanded ? "chevron-up" : "information-circle-outline"}
          size={16}
          color={LuzRD.muted}
        />
        <Text style={styles.howToggleText}>
          {expanded ? "Ocultar" : "Cómo sube tu confianza"}
        </Text>
      </Pressable>

      {expanded && (
        <View style={styles.howBox}>
          {TRUST_HOW_IT_WORKS.map((line) => (
            <View key={line} style={styles.howRow}>
              <View style={styles.howDot} />
              <Text style={styles.howText}>{line}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rankCard: {
    backgroundColor: "#1e293b",
    borderRadius: 24,
    padding: 20,
    borderWidth: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 6,
  },
  cardLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15, 23, 42, 0.35)",
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  rankTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  rankLeft: {
    width: "28%",
    alignItems: "center",
    justifyContent: "center",
  },
  rankIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  rankRight: {
    flex: 1,
    paddingLeft: 4,
  },
  rankName: {
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.3,
    marginBottom: 4,
  },
  rankScore: {
    color: "#e2e8f0",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  weightLabel: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(148,163,184,0.25)",
    overflow: "hidden",
    marginBottom: 6,
  },
  progressBar: {
    height: "100%",
    borderRadius: 3,
  },
  rankHelpText: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "600",
  },
  blurb: {
    marginTop: 14,
    color: "#cbd5e1",
    fontSize: 13,
    lineHeight: 18,
  },
  rankingButton: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  rankingButtonText: {
    flex: 1,
    color: "#f8fafc",
    fontSize: 13,
    fontWeight: "800",
  },
  howToggle: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  howToggleText: {
    color: LuzRD.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  howBox: {
    marginTop: 10,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    borderRadius: 14,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  howRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  howDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: LuzRD.primary,
    marginTop: 5,
  },
  howText: {
    flex: 1,
    color: "#94a3b8",
    fontSize: 12,
    lineHeight: 17,
  },
});
