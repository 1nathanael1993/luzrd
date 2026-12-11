import { CustomAlert } from "@/components/CustomAlert";
import { LuzRD } from "@/constants/Colors";
import { darkMapStyle } from "@/constants/MapStyles";
import { latLngToUserHex, normalizeH3Index } from "@/lib/h3-grid";
import { getRemoteReportAvailability } from "@/lib/remoteReportActions";
import { fetchDeviceHexVoteState } from "@/services/deviceVoteState";
import { fetchHexGridSnapshot } from "@/services/hexGridStatus";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as Location from "expo-location";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { PROVIDER_GOOGLE, type Region } from "react-native-maps";

export interface SavedZoneOption {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

const DOMINICAN_REPUBLIC = {
  latitude: 18.4861,
  longitude: -69.9312,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

interface ReportRemoteMapPickerProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (lat: number, lng: number, status: "SIN_LUZ" | "CON_LUZ") => void;
  /** Región inicial del mapa (ej. ubicación del usuario). */
  initialRegion?: { latitude: number; longitude: number } | null;
  /** Radio en metros: no se puede reportar remoto dentro de esta distancia de la ubicación del usuario. */
  reportRadiusM?: number;
  /** Ubicaciones de monitoreo guardadas: se muestran en el mapa y como chips para elegir rápido. */
  savedZones?: SavedZoneOption[];
  /** Grillas de apagones actuales para detectar si el punto seleccionado tiene falla. */
  grids?: any[];
}

/**
 * Modal para elegir en el mapa la ubicación del apagón en reportes remotos.
 * No se permite reportar si el pin está dentro del radio de la ubicación actual del usuario.
 */
const COORD_EPS = 1e-6;
function sameCoord(
  a: { latitude: number; longitude: number },
  b: { lat: number; lng: number },
): boolean {
  return (
    Math.abs(a.latitude - b.lat) < COORD_EPS &&
    Math.abs(a.longitude - b.lng) < COORD_EPS
  );
}

export function ReportRemoteMapPicker({
  visible,
  onClose,
  onConfirm,
  initialRegion,
  reportRadiusM = 1000,
  savedZones = [],
  grids = [],
}: ReportRemoteMapPickerProps) {
  const [selected, setSelected] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const mapRef = useRef<MapView>(null);
  const mapDeltaRef = useRef({ latitudeDelta: 0.012, longitudeDelta: 0.012 });
  const searchRef = useRef("");

  const selectedZone =
    (selected && savedZones.find((z) => sameCoord(selected, z))) ?? null;

  const region = initialRegion
    ? {
        ...DOMINICAN_REPUBLIC,
        latitude: initialRegion.latitude,
        longitude: initialRegion.longitude,
      }
    : DOMINICAN_REPUBLIC;

  const isWithinUserZone =
    selected && initialRegion
      ? haversineMeters(
          initialRegion.latitude,
          initialRegion.longitude,
          selected.latitude,
          selected.longitude,
        ) <= reportRadiusM
      : false;

  const [hexVoteLoading, setHexVoteLoading] = useState(false);
  const [hexVoteState, setHexVoteState] = useState<Awaited<
    ReturnType<typeof fetchDeviceHexVoteState>
  > | null>(null);
  const [fetchedGrid, setFetchedGrid] = useState<Awaited<
    ReturnType<typeof fetchHexGridSnapshot>
  > | null>(null);

  const selectedHex = useMemo(() => {
    if (!selected) return null;
    try {
      return latLngToUserHex(selected.latitude, selected.longitude);
    } catch {
      return null;
    }
  }, [selected]);

  const viewportGrid = useMemo(() => {
    if (!selectedHex) return null;
    return (
      grids.find((g) => normalizeH3Index(g.h3_index) === selectedHex) ?? null
    );
  }, [selectedHex, grids]);

  const selectedGrid = fetchedGrid ?? viewportGrid;

  useEffect(() => {
    if (!selected || !visible || !selectedHex) {
      setHexVoteState(null);
      setFetchedGrid(null);
      return;
    }

    let cancelled = false;

    setHexVoteLoading(true);
    Promise.all([
      fetchDeviceHexVoteState(selectedHex),
      fetchHexGridSnapshot(selectedHex),
    ])
      .then(([vote, grid]) => {
        if (!cancelled) {
          setHexVoteState(vote);
          setFetchedGrid(grid);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHexVoteState(null);
          setFetchedGrid(null);
        }
      })
      .finally(() => {
        if (!cancelled) setHexVoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selected, selectedHex, visible]);

  const remoteActions = useMemo(
    () => getRemoteReportAvailability(selectedGrid, hexVoteState),
    [selectedGrid, hexVoteState],
  );

  /** El punto reportado = centro del mapa. El pin es un overlay fijo (siempre visible). */
  const applyMapCenter = useCallback((latitude: number, longitude: number) => {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    setSelected({ latitude, longitude });
  }, []);

  const animateMapTo = useCallback(
    (latitude: number, longitude: number, deltas?: {
      latitudeDelta: number;
      longitudeDelta: number;
    }) => {
      const nextDeltas = deltas ?? mapDeltaRef.current;
      mapDeltaRef.current = nextDeltas;
      applyMapCenter(latitude, longitude);
      mapRef.current?.animateToRegion(
        {
          latitude,
          longitude,
          ...nextDeltas,
        },
        220,
      );
    },
    [applyMapCenter],
  );

  const handleRegionChangeComplete = useCallback(
    (next: Region) => {
      mapDeltaRef.current = {
        latitudeDelta: next.latitudeDelta || mapDeltaRef.current.latitudeDelta,
        longitudeDelta:
          next.longitudeDelta || mapDeltaRef.current.longitudeDelta,
      };
      applyMapCenter(next.latitude, next.longitude);
    },
    [applyMapCenter],
  );

  const handleMapPress = useCallback(
    (e: {
      nativeEvent: { coordinate?: { latitude: number; longitude: number } };
    }) => {
      Keyboard.dismiss();
      const coordinate = e.nativeEvent?.coordinate;
      if (
        !coordinate ||
        !Number.isFinite(coordinate.latitude) ||
        !Number.isFinite(coordinate.longitude)
      ) {
        return;
      }
      // Centrar el mapa bajo el pin fijo (no usamos Marker nativo: falla en Android/Modal).
      animateMapTo(coordinate.latitude, coordinate.longitude);
    },
    [animateMapTo],
  );

  const selectZone = useCallback(
    (zone: SavedZoneOption) => {
      Keyboard.dismiss();
      animateMapTo(zone.lat, zone.lng, {
        latitudeDelta: 0.006,
        longitudeDelta: 0.006,
      });
    },
    [animateMapTo],
  );

  const handleSearch = useCallback(async () => {
    const q = searchRef.current.trim();
    if (!q) return;
    setIsSearching(true);
    Keyboard.dismiss();
      try {
        // En iOS, el geocoder nativo (Apple) es malo en RD.
        // Intentamos usar la API de Google si tenemos la llave.
        const expoConfig = Constants.expoConfig;
        const apiKey = (expoConfig?.extra as any)?.googleMapsApiKey || 
                       (expoConfig as any)?.ios?.config?.googleMapsApiKey || 
                       (expoConfig as any)?.android?.config?.googleMaps?.apiKey;
        
        let coords: { latitude: number; longitude: number } | null = null;

        if (apiKey) {
          // Limpiar búsqueda: "Res.Alma" -> "Residencial Alma"
          let cleanQuery = q.toLowerCase()
            .replace(/res\./gi, "Residencial ")
            .replace(/res /gi, "Residencial ")
            .replace(/\s\s+/g, ' ')
            .trim();

          const fullQuery = cleanQuery.toLowerCase().includes("republica dominicana") || cleanQuery.toLowerCase().includes(", rd")
            ? cleanQuery
            : `${cleanQuery}, RD`;

          const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
              fullQuery
            )}&key=${apiKey}&region=do&components=country:do`;

          const response = await fetch(url);
          const data = await response.json();
          
          if (data.status === "OK" && data.results.length > 0) {
            const loc = data.results[0].geometry.location;
            coords = { latitude: loc.lat, longitude: loc.lng };
          } else if (data.status === "ZERO_RESULTS") {
             // Fallback sin restricción estricta si falla
             const fallbackResponse = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(fullQuery)}&key=${apiKey}&region=do`);
             const fallbackData = await fallbackResponse.json();
             if (fallbackData.status === "OK" && fallbackData.results.length > 0) {
               const loc = fallbackData.results[0].geometry.location;
               coords = { latitude: loc.lat, longitude: loc.lng };
             }
          } else if (data.status === "REQUEST_DENIED") {
             console.error("Google Maps API Error:", data.error_message);
          }
        }

        // Fallback al geocoder nativo si falla Google o no hay llave
        if (!coords) {
          const results = await Location.geocodeAsync(q);
          if (results.length > 0) {
            coords = {
              latitude: results[0].latitude,
              longitude: results[0].longitude,
            };
          }
        }

        if (coords) {
          animateMapTo(coords.latitude, coords.longitude, {
            latitudeDelta: 0.006,
            longitudeDelta: 0.006,
          });
        } else {
        CustomAlert.alert(
          "Sin resultados",
          'No encontramos ese lugar. Prueba con calle, sector o negocio más específico, o añade ", RD" al final.',
        );
      }
    } catch (err) {
      console.error("Error buscando dirección:", err);
      CustomAlert.alert("Error", "Hubo un problema con la búsqueda.");
    } finally {
      setIsSearching(false);
    }
  }, [animateMapTo]);

  const handleReportHere = (status: "SIN_LUZ" | "CON_LUZ") => {
    if (!selected || isWithinUserZone) return;
    if (status === "SIN_LUZ" && !remoteActions.canSinLuz) return;
    if (status === "CON_LUZ" && !remoteActions.canConLuz) return;
    onConfirm(selected.latitude, selected.longitude, status);
  };

  const handleClose = () => {
    setSelected(null);
    setSearchQuery("");
    setHexVoteState(null);
    setFetchedGrid(null);
    onClose();
  };

  const contextBannerStyle = useMemo(() => {
    switch (remoteActions.contextTone) {
      case "outage":
        return styles.contextBannerOutage;
      case "dispute":
        return styles.contextBannerDispute;
      case "restored":
        return styles.contextBannerRestored;
      default:
        return styles.contextBannerNeutral;
    }
  }, [remoteActions.contextTone]);

  const showActionHints =
    selected &&
    !isWithinUserZone &&
    !hexVoteLoading &&
    (!remoteActions.canSinLuz || !remoteActions.canConLuz);

  const handleCenterOnMe = () => {
    if (initialRegion) {
      animateMapTo(initialRegion.latitude, initialRegion.longitude, {
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      });
      return;
    }
    Location.getLastKnownPositionAsync()
      .then((loc) => {
        if (loc) {
          animateMapTo(loc.coords.latitude, loc.coords.longitude, {
            latitudeDelta: 0.012,
            longitudeDelta: 0.012,
          });
        }
      })
      .catch(() => {});
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header en scroll aparte: el mapa NO debe vivir dentro de ScrollView
              (en Android eso desfasa el toque vs la coordenada del pin). */}
          <ScrollView
            style={styles.headerScroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            nestedScrollEnabled
          >
            <Text style={styles.title}>Reportar remoto</Text>

            <View style={{ paddingBottom: 8 }}>
              <Text style={styles.subtitle}>
                Mueve el mapa o tócalo: el pin fijo del centro marca el punto.
                Luego elige si se fue la luz o si ya volvió.
              </Text>

              <View style={styles.searchRow}>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="search"
                    size={18}
                    color={LuzRD.muted}
                    style={styles.searchIcon}
                  />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Calle, sector..."
                    placeholderTextColor={LuzRD.muted}
                    value={searchQuery}
                    onChangeText={(text) => {
                      setSearchQuery(text);
                      searchRef.current = text;
                    }}
                    onSubmitEditing={handleSearch}
                    returnKeyType="search"
                    editable={!isSearching}
                  />
                  {searchQuery.length > 0 && (
                    <Pressable
                      onPress={() => setSearchQuery("")}
                      style={styles.clearButton}
                    >
                      <Ionicons
                        name="close-circle"
                        size={18}
                        color={LuzRD.muted}
                      />
                    </Pressable>
                  )}
                </View>
                <TouchableOpacity
                  onPress={handleSearch}
                  hitSlop={30}
                  disabled={isSearching}
                  activeOpacity={0.7}
                  style={[
                    styles.searchButton,
                    (isSearching || !searchQuery.trim()) &&
                      styles.searchButtonDisabled,
                  ]}
                >
                  {isSearching ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="arrow-forward" size={20} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {savedZones.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipsScroll}
                contentContainerStyle={styles.chipsContent}
                keyboardShouldPersistTaps="always"
              >
                {savedZones.map((zone) => {
                  const isSelected = selectedZone?.id === zone.id;
                  return (
                    <TouchableOpacity
                      key={zone.id}
                      onPress={() => selectZone(zone)}
                      activeOpacity={0.7}
                      style={[styles.chip, isSelected && styles.chipSelected]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          isSelected && styles.chipTextSelected,
                        ]}
                        numberOfLines={1}
                      >
                        {zone.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </ScrollView>

          {isWithinUserZone && (
            <View style={styles.warningBanner}>
              <Ionicons name="warning" size={20} color="#fbbf24" />
              <Text style={styles.warningText}>
                Muy cerca de tu ubicación. Elige un lugar más lejano.
              </Text>
            </View>
          )}

          <View style={styles.mapWrap} collapsable={false}>
            <MapView
              ref={mapRef}
              provider={PROVIDER_GOOGLE}
              style={styles.map}
              initialRegion={region}
              onMapReady={() => {
                applyMapCenter(region.latitude, region.longitude);
              }}
              onRegionChangeComplete={handleRegionChangeComplete}
              onPress={handleMapPress}
              onPoiClick={handleMapPress}
              mapType="standard"
              customMapStyle={darkMapStyle}
              showsBuildings={false}
              showsUserLocation
              showsMyLocationButton={false}
              toolbarEnabled={false}
              scrollEnabled
              zoomEnabled
              pitchEnabled={false}
              rotateEnabled={false}
              moveOnMarkerPress={false}
            />
            {/* Pin overlay fijo: no depende de Marker nativo (invisible/desfasado en Android). */}
            <View style={styles.centerPinWrap} pointerEvents="none">
              <Ionicons
                name="location-sharp"
                size={44}
                color={LuzRD.primary}
                style={styles.centerPinIcon}
              />
              <View style={styles.centerPinShadow} />
            </View>
            <Pressable
              onPress={handleCenterOnMe}
              style={({ pressed }) => [
                styles.locateButton,
                pressed && styles.buttonPressed,
              ]}
              hitSlop={12}
            >
              <Ionicons name="locate" size={22} color="#fff" />
            </Pressable>
          </View>

          {selected && !isWithinUserZone && (
            <View style={[styles.contextBanner, contextBannerStyle]}>
              {hexVoteLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons
                  name={
                    remoteActions.episodeActive
                      ? "flash-off"
                      : remoteActions.contextTone === "restored"
                        ? "flash"
                        : "information-circle"
                  }
                  size={18}
                  color="#fff"
                />
              )}
              <Text style={styles.contextBannerText}>
                {hexVoteLoading
                  ? "Consultando tu historial en esta zona…"
                  : remoteActions.contextMessage}
              </Text>
            </View>
          )}

          <View style={styles.actions}>
            {!selected || isWithinUserZone ? (
              <View style={[styles.confirmButton, styles.confirmButtonDisabled]}>
                <Text style={styles.confirmButtonLabel}>
                  {!selected ? "Ajusta el mapa" : "Zona no permitida"}
                </Text>
              </View>
            ) : hexVoteLoading ? (
              <View style={[styles.confirmButton, styles.confirmButtonDisabled]}>
                <ActivityIndicator size="small" color="#fff" />
                <Text style={[styles.confirmButtonLabel, { marginLeft: 8 }]}>
                  Preparando opciones…
                </Text>
              </View>
            ) : (
              <>
                {remoteActions.canSinLuz && (
                  <TouchableOpacity
                    onPress={() => handleReportHere("SIN_LUZ")}
                    activeOpacity={0.8}
                    style={styles.confirmButton}
                  >
                    <Ionicons
                      name="flash-off"
                      size={20}
                      color="#fff"
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.confirmButtonLabel}>
                      {remoteActions.sinLuzLabel} 🔌
                    </Text>
                  </TouchableOpacity>
                )}
                {remoteActions.canConLuz && (
                  <TouchableOpacity
                    onPress={() => handleReportHere("CON_LUZ")}
                    activeOpacity={0.8}
                    style={[styles.confirmButton, styles.confirmButtonConLuz]}
                  >
                    <Ionicons
                      name="flash"
                      size={20}
                      color="#fff"
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.confirmButtonLabel}>
                      {remoteActions.conLuzLabel} 💡
                    </Text>
                  </TouchableOpacity>
                )}
                {!remoteActions.canSinLuz && !remoteActions.canConLuz && (
                  <View style={[styles.confirmButton, styles.confirmButtonDisabled]}>
                    <Text style={styles.confirmButtonLabel}>
                      No hay acciones disponibles aquí
                    </Text>
                  </View>
                )}
              </>
            )}
            {showActionHints && (
              <Text style={styles.actionHint}>
                {!remoteActions.canSinLuz && remoteActions.sinLuzHint
                  ? remoteActions.sinLuzHint
                  : remoteActions.conLuzHint}
              </Text>
            )}
            <Pressable
              onPress={handleClose}
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.cancelButtonLabel}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: LuzRD.surfaceCard,
    borderRadius: 24,
    padding: 24,
    maxHeight: Dimensions.get("window").height * 0.9,
    height: Dimensions.get("window").height * 0.85,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: LuzRD.muted,
    marginBottom: 14,
    lineHeight: 20,
  },
  headerScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 2,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  clearButton: {
    padding: 4,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: "#fff",
  },
  searchButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: LuzRD.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: LuzRD.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  searchButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  searchButtonDisabled: {
    opacity: 0.4,
    backgroundColor: "#334155",
  },
  chipsScroll: {
    marginBottom: 12,
    minHeight: 44,
  },
  chipsContent: {
    flexDirection: "row",
    paddingRight: 20,
    paddingVertical: 4,
  },
  chip: {
    marginRight: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  chipSelected: {
    backgroundColor: "rgba(225, 29, 72, 0.15)",
    borderColor: LuzRD.primary,
  },
  chipText: {
    color: LuzRD.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextSelected: {
    color: "#fff",
    fontWeight: "700",
  },
  warningBanner: {
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.3)",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  warningText: {
    color: "#fbbf24",
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  contextBanner: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
  },
  contextBannerNeutral: {
    backgroundColor: "rgba(148, 163, 184, 0.12)",
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  contextBannerOutage: {
    backgroundColor: "rgba(225, 29, 72, 0.12)",
    borderColor: "rgba(225, 29, 72, 0.35)",
  },
  contextBannerDispute: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderColor: "rgba(245, 158, 11, 0.35)",
  },
  contextBannerRestored: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  contextBannerText: {
    color: "#e2e8f0",
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    lineHeight: 18,
  },
  confirmButtonConLuz: {
    backgroundColor: LuzRD.success,
    shadowColor: LuzRD.success,
  },
  actionHint: {
    color: LuzRD.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    paddingHorizontal: 4,
  },
  mapWrap: {
    flex: 1,
    minHeight: 220,
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    position: "relative",
    backgroundColor: "#0f172a",
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  centerPinWrap: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 44,
    height: 44,
    marginLeft: -22,
    // La punta del icono location-sharp queda en el centro exacto del mapa
    marginTop: -44,
    alignItems: "center",
    justifyContent: "flex-end",
    zIndex: 2,
  },
  centerPinIcon: {
    textShadowColor: "rgba(0,0,0,0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  centerPinShadow: {
    position: "absolute",
    bottom: -2,
    width: 10,
    height: 4,
    borderRadius: 5,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  locateButton: {
    position: "absolute",
    bottom: 12,
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  actions: {
    gap: 10,
    paddingTop: 4,
  },
  confirmButton: {
    backgroundColor: LuzRD.primary,
    paddingVertical: 14,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: LuzRD.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  confirmButtonDisabled: {
    opacity: 0.5,
    backgroundColor: "#334155",
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmButtonLabel: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelButtonLabel: {
    color: LuzRD.muted,
    fontSize: 15,
    fontWeight: "600",
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
