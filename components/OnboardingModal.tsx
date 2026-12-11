import { LuzRD } from "@/constants/Colors";
import { trackEvent } from "@/services/analytics";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import {
  Dimensions,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface OnboardingModalProps {
  visible: boolean;
  onClose: () => void;
  onAddZone: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  visible,
  onClose,
  onAddZone,
}) => {
  useEffect(() => {
    if (visible) {
      trackEvent("onboarding_modal_viewed");
    }
  }, [visible]);

  const handleAddZone = () => {
    trackEvent("onboarding_modal_accepted");
    onAddZone();
  };

  const handleClose = () => {
    trackEvent("onboarding_modal_dismissed");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />

        <View style={styles.container}>
          <LinearGradient
            colors={["#1e293b", "#0f172a"]}
            style={styles.card}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
          >
            {/* Header Icon */}
            <View style={styles.iconContainer}>
              <View style={styles.iconPulse}>
                <Ionicons name="radio" size={40} color={LuzRD.success} />
              </View>
            </View>

            {/* Content */}
            <Text style={styles.title}>¡Que no te agarren asando batatas! 🍠</Text>

            <Text style={styles.body}>
              Si solo usas el GPS, LuzRD te pierde el rastro cuando salgas. 
              Deja el "radar" encendido en tu casa o el trabajo para avisarte 
              si se fue la luz aunque estés lejos.
            </Text>

            <Text style={styles.highlight}>
              Asegura tu tranquilidad. Recibe alertas de tus lugares importantes
              aunque tengas la app cerrada por días. ¡Cuida tus equipos! 🔌
            </Text>

            {/* Actions */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.primaryButton}
                activeOpacity={0.8}
                onPress={handleAddZone}
              >
                <Text style={styles.primaryButtonText}>
                  Activar radar en mi zona 📡
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                activeOpacity={0.6}
                onPress={handleClose}
              >
                <Text style={styles.secondaryButtonText}>
                  Explorar el mapa primero
                </Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  container: {
    width: "100%",
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: "#1e293b",
    borderRadius: 32,
    padding: 30,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  iconContainer: {
    marginBottom: 20,
  },
  iconPulse: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.2)",
  },
  title: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  body: {
    color: "#94a3b8",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    marginBottom: 12,
  },
  highlight: {
    color: "#cbd5e1",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    fontWeight: "600",
    marginBottom: 32,
  },
  actions: {
    width: "100%",
    gap: 12,
  },
  primaryButton: {
    backgroundColor: LuzRD.success,
    width: "100%",
    paddingVertical: 18,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: LuzRD.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryButtonText: {
    color: "#0f172a",
    fontSize: 18,
    fontWeight: "800",
  },
  secondaryButton: {
    width: "100%",
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: "#64748b",
    fontSize: 15,
    fontWeight: "600",
  },
});
