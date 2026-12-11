import { LuzRD } from "@/constants/Colors";
import React, { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const { width: W, height: H } = Dimensions.get("window");
const PARTICLE_COUNT = 18;
const COLORS = ["#fbbf24", "#34d399", "#60a5fa", "#f472b6", "#a78bfa", "#fff"];

type Particle = {
  x: number;
  delay: number;
  color: string;
  size: number;
  drift: number;
};

export type HeroLightCelebrationProps = {
  visible: boolean;
  /** true = cerraste o tipped el hex a RESTORED / solo_close */
  isHero: boolean;
  /** restore = volvió la luz; outage = se fue (gracias sin puntos extra). */
  tone?: "restore" | "outage";
  onClose: () => void;
};

/**
 * Celebración ligera al confirmar «VOLVIÓ LA LUZ».
 * Sin deps nuevas: Animated nativo + Modal.
 */
export function HeroLightCelebration({
  visible,
  isHero,
  tone = "restore",
  onClose,
}: HeroLightCelebrationProps) {
  const backdrop = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;
  const particles = useMemo<Particle[]>(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
        x: (W * (i + 0.5)) / PARTICLE_COUNT + (Math.random() * 20 - 10),
        delay: Math.random() * 400,
        color: COLORS[i % COLORS.length],
        size: 6 + Math.random() * 8,
        drift: Math.random() * 60 - 30,
      })),
    [],
  );
  const particleAnims = useRef(
    particles.map(() => new Animated.Value(0)),
  ).current;

  useEffect(() => {
    if (!visible) {
      backdrop.setValue(0);
      card.setValue(0);
      particleAnims.forEach((a) => a.setValue(0));
      return;
    }

    Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(card, {
        toValue: 1,
        friction: 7,
        tension: 80,
        useNativeDriver: true,
      }),
      ...particleAnims.map((anim, i) =>
        Animated.timing(anim, {
          toValue: 1,
          duration: 1600 + Math.random() * 600,
          delay: particles[i].delay,
          useNativeDriver: true,
        }),
      ),
    ]).start();
  }, [visible, backdrop, card, particleAnims, particles]);

  if (!visible) return null;

  const title =
    tone === "outage"
      ? "¡Gracias por reportar! ⚡"
      : isHero
        ? "¡Héroe de la Luz! ⚡"
        : "¡Gracias por avisar! 💡";
  const body =
    tone === "outage"
      ? "Quedó registrado. Hoy ya sumaste tus puntos por confirmar; el vaivén sigue ayudando al mapa."
      : isHero
        ? "Tu confirmación ayudó a limpiar el mapa. Así evitamos hexágonos fantasma cuando ya hay luz."
        : "Marcaste que volvió la luz. Cuando más vecinos confirmen, el sector se limpia más rápido.";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
        {particles.map((p, i) => {
          const anim = particleAnims[i];
          const translateY = anim.interpolate({
            inputRange: [0, 1],
            outputRange: [-40, H * 0.55],
          });
          const translateX = anim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, p.drift],
          });
          const opacity = anim.interpolate({
            inputRange: [0, 0.15, 0.75, 1],
            outputRange: [0, 1, 1, 0],
          });
          return (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                styles.particle,
                {
                  left: p.x,
                  width: p.size,
                  height: p.size,
                  borderRadius: p.size / 2,
                  backgroundColor: p.color,
                  opacity,
                  transform: [{ translateY }, { translateX }],
                },
              ]}
            />
          );
        })}

        <Animated.View
          style={[
            styles.card,
            {
              opacity: card,
              transform: [
                {
                  scale: card.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.88, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: isHero ? "#f59e0b33" : "#10b98133" },
            ]}
          >
            <Ionicons
              name={isHero ? "trophy" : "flash"}
              size={36}
              color={isHero ? "#fbbf24" : "#34d399"}
            />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          {isHero && (
            <Text style={styles.hint}>
              La precisión limpia el mapa. El spam no suma puntos.
            </Text>
          )}
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.button,
              pressed && { opacity: 0.88 },
            ]}
          >
            <Text style={styles.buttonLabel}>Seguir en el mapa</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  particle: {
    position: "absolute",
    top: 0,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: LuzRD.surfaceCard ?? "#1e293b",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  title: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 8,
  },
  body: {
    color: "#cbd5e1",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 10,
  },
  hint: {
    color: "#94a3b8",
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    marginBottom: 16,
    fontStyle: "italic",
  },
  button: {
    marginTop: 4,
    backgroundColor: LuzRD.primary,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 16,
    width: "100%",
    alignItems: "center",
  },
  buttonLabel: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 15,
  },
});
