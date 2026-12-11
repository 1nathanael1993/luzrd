import { CustomAlert } from "@/components/CustomAlert";
import { LuzRD } from "@/constants/Colors";
import { darkMapStyle } from "@/constants/MapStyles";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import Constants from "expo-constants";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const DOMINICAN_REPUBLIC = {
  latitude: 18.4861,
  longitude: -69.9312,
  latitudeDelta: 0.1,
  longitudeDelta: 0.1,
};

const MAX_SAVED_ZONES = 5;

interface SavedZone {
  id: string;
  name: string;
  location: string; // WKB/EWKT from PostGIS
  notify_enabled: boolean;
  coords?: { lat: number; lng: number };
}

export default function SavedZonesScreen() {
  const insets = useSafeAreaInsets();
  const [zones, setZones] = useState<SavedZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [selectedCoords, setSelectedCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [initialRegion, setInitialRegion] = useState<
    typeof DOMINICAN_REPUBLIC | null
  >(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const pickerMapRef = useRef<MapView>(null);
  const [defaultZoneId, setDefaultZoneId] = useState<string | null>(null);

  const DEFAULT_ZONE_STORAGE_KEY = "luzrd_default_zone_id";

  const loadDefaultZone = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(DEFAULT_ZONE_STORAGE_KEY);
      if (stored) {
        setDefaultZoneId(stored);
      } else {
        setDefaultZoneId(null);
      }
    } catch {
      // En caso de error, simplemente no marcamos zona por defecto
      setDefaultZoneId(null);
    }
  }, []);

  const placePin = useCallback((latitude: number, longitude: number) => {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    setSelectedCoords({ latitude, longitude });
    Keyboard.dismiss();
  }, []);

  const startEditing = (zone: SavedZone) => {
    setEditingZoneId(zone.id);
    setNewName(zone.name);
    setSearchQuery("");
    const lat = zone.coords?.lat;
    const lng = zone.coords?.lng;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      setSelectedCoords({ latitude: lat as number, longitude: lng as number });
      setTimeout(() => {
        pickerMapRef.current?.animateToRegion(
          {
            latitude: lat as number,
            longitude: lng as number,
            latitudeDelta: 0.012,
            longitudeDelta: 0.012,
          },
          400,
        );
      }, 350);
    } else {
      setSelectedCoords(null);
    }
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    setEditingZoneId(null);
    setNewName("");
    setSelectedCoords(null);
    setSearchQuery("");
    setIsLoadingLocation(false);
  };

  const loadCurrentLocationAsSelection = useCallback(async () => {
    setIsLoadingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        CustomAlert.alert(
          "Ubicación requerida",
          "Activa el GPS para usar tu ubicación actual.",
        );
        return false;
      }

      let loc = await Location.getLastKnownPositionAsync();
      if (!loc) {
        loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      }
      if (!loc) return false;

      const { latitude, longitude } = loc.coords;
      setSelectedCoords({ latitude, longitude });
      pickerMapRef.current?.animateToRegion(
        {
          latitude,
          longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        600,
      );
      return true;
    } catch (e) {
      console.error("Error al obtener ubicación:", e);
      CustomAlert.alert(
        "Error",
        "No pudimos obtener tu ubicación. Intenta de nuevo o busca manualmente.",
      );
      return false;
    } finally {
      setIsLoadingLocation(false);
    }
  }, []);

  const openNewZoneModal = useCallback(() => {
    setEditingZoneId(null);
    setNewName("");
    setSearchQuery("");
    setSelectedCoords(null);
    setModalVisible(true);
    setTimeout(() => {
      loadCurrentLocationAsSelection();
    }, 300);
  }, [loadCurrentLocationAsSelection]);

  const { new: isNew } = useLocalSearchParams();

  useEffect(() => {
    if (isNew === "true") {
      openNewZoneModal();
    }
  }, [isNew, openNewZoneModal]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      // En iOS, el geocoder nativo (Apple) es malo en RD.
      // Intentamos usar la API de Google si tenemos la llave.
      const expoConfig = Constants.expoConfig;
      // Buscamos en todas las ubicaciones posibles de la configuración
      const apiKey = (expoConfig?.extra as any)?.googleMapsApiKey || 
                     (expoConfig as any)?.ios?.config?.googleMapsApiKey || 
                     (expoConfig as any)?.android?.config?.googleMaps?.apiKey;
      
      let coords: { latitude: number; longitude: number } | null = null;

      if (apiKey) {
        // Limpiar búsqueda: "Res.Alma" -> "Residencial Alma"
        let cleanQuery = searchQuery.toLowerCase()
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
          // Tomamos el primer resultado que suele ser el más exacto
          const result = data.results[0];
          const loc = result.geometry.location;
          coords = { latitude: loc.lat, longitude: loc.lng };
          
          // Si el nombre que encontró Google es muy diferente, lo usamos para el input
          if (result.formatted_address && !searchQuery.includes(result.formatted_address.split(',')[0])) {
             // Opcional: podrías actualizar el input aquí, pero mejor solo mover el mapa
          }
        } else if (data.status === "ZERO_RESULTS") {
           // Si falla con la restricción estricta de país, intentamos una vez más sin componentes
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
        const results = await Location.geocodeAsync(searchQuery);
        if (results.length > 0) {
          coords = {
            latitude: results[0].latitude,
            longitude: results[0].longitude,
          };
        }
      }

      if (coords) {
        const { latitude, longitude } = coords;
        // Mover el mapa y seleccionar
        pickerMapRef.current?.animateToRegion(
          {
            latitude,
            longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          },
          1000
        );
        setSelectedCoords({ latitude, longitude });
      } else {
        CustomAlert.alert(
          "Sin resultados",
          'No encontramos esa dirección. Prueba con algo más específico o añade ", RD" al final.',
        );
      }
    } catch (err) {
      console.error("Error buscando dirección:", err);
      CustomAlert.alert("Error", "Hubo un problema con la búsqueda.");
    } finally {
      setIsSearching(false);
    }
  };

  const fetchZones = useCallback(async () => {
    try {
      setLoading(true);
      // Intentamos usar la RPC para obtener coordenadas limpias
      const { data: dataWithCoords, error } = await supabase.rpc(
        "get_saved_locations_with_coords",
      );

      if (!error && dataWithCoords) {
        setZones(dataWithCoords as SavedZone[]);
      } else {
        // Fallback: consulta directa a la tabla
        const { data: rawData, error: rawError } = await supabase
          .from("user_saved_locations")
          .select("*")
          .order("created_at", { ascending: false });

        if (rawError) throw rawError;
        setZones(rawData as SavedZone[]);
      }
    } catch (err) {
      console.error("Error fetching zones:", err);
      // Solo mostramos alerta si no es un error de cancelación del efecto
    } finally {
      if (true) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchZones();
      loadDefaultZone();
    }, [fetchZones, loadDefaultZone]),
  );

  useEffect(() => {
    // Get current location for initial map region
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low })
      .then((pos) => {
        setInitialRegion({
          ...DOMINICAN_REPUBLIC,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      })
      .catch(() => setInitialRegion(DOMINICAN_REPUBLIC));
  }, []);

  const toggleNotify = async (id: string, currentValue: boolean) => {
    try {
      const { error } = await (supabase.from("user_saved_locations") as any)
        .update({ notify_enabled: !currentValue })
        .eq("id", id);

      if (error) throw error;
      setZones(
        zones.map((z) =>
          z.id === id ? { ...z, notify_enabled: !currentValue } : z,
        ),
      );
    } catch (err) {
      CustomAlert.alert("Error", "No se pudo actualizar la zona.");
    }
  };

  const deleteZone = async (id: string) => {
    CustomAlert.alert(
      "¿Eliminar zona?",
      "Dejarás de recibir alertas de esta ubicación.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("user_saved_locations")
                .delete()
                .eq("id", id);

              if (error) throw error;
              setZones(zones.filter((z) => z.id !== id));
              if (id === defaultZoneId) {
                await AsyncStorage.removeItem(DEFAULT_ZONE_STORAGE_KEY);
                setDefaultZoneId(null);
              }
            } catch (err) {
              CustomAlert.alert("Error", "No se pudo eliminar la zona.");
            }
          },
        },
      ],
    );
  };

  const toggleDefaultZone = async (id: string) => {
    try {
      if (id === defaultZoneId) {
        await AsyncStorage.removeItem(DEFAULT_ZONE_STORAGE_KEY);
        setDefaultZoneId(null);
      } else {
        await AsyncStorage.setItem(DEFAULT_ZONE_STORAGE_KEY, id);
        setDefaultZoneId(id);
      }
    } catch {
      CustomAlert.alert("Error", "No se pudo actualizar la zona principal.");
    }
  };

  const saveZone = async () => {
    if (!newName.trim()) {
      CustomAlert.alert("Incompleto", "Por favor ponle un nombre.");
      return;
    }

    if (!selectedCoords) {
      CustomAlert.alert(
        "Incompleto",
        "Por favor selecciona una ubicación en el mapa.",
      );
      return;
    }

    try {
      setSaving(true);

      if (editingZoneId) {
        const { data, error } = await (supabase.rpc as any)(
          "update_saved_location",
          {
            p_id: editingZoneId,
            p_name: newName.trim(),
            p_lat: selectedCoords.latitude,
            p_lng: selectedCoords.longitude,
          },
        );
        if (error) throw error;
        if (data && data.ok === false) {
          CustomAlert.alert(
            "Error",
            data.reason || "No se pudo actualizar la zona.",
          );
          return;
        }
        CustomAlert.alert(
          "¡Actualizado!",
          "Nombre y ubicación de la zona guardados.",
        );
      } else {
        // MODO CREACIÓN: RPC que valida el tope de zonas
        const { data, error } = await (supabase.rpc as any)(
          "add_saved_location",
          {
            p_name: newName.trim(),
            p_lat: parseFloat(selectedCoords!.latitude.toString()),
            p_lng: parseFloat(selectedCoords!.longitude.toString()),
          },
        );

        if (error) throw error;

        if (data && !(data as any).ok) {
          if ((data as any).reason === "limit_reached") {
            CustomAlert.alert(
              "Límite alcanzado",
              `Solo puedes tener hasta ${MAX_SAVED_ZONES} zonas guardadas.`,
            );
          } else {
            CustomAlert.alert(
              "Error",
              (data as any).reason || "No se pudo guardar la zona.",
            );
          }
          return;
        }
        CustomAlert.alert(
          "¡Zona Guardada!",
          "Te avisaremos si se va la luz aquí.",
        );
      }

      handleCloseModal();
      fetchZones();
    } catch (err) {
      console.error("Error saving zone:", err);
      CustomAlert.alert("Error", "Ocurrió un error al procesar la zona.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-[#0f172a]">
      <Stack.Screen
        options={
          {
            title: "Mis Zonas",
            headerTitleStyle: { fontWeight: "900", color: "#fff" },
            headerStyle: { backgroundColor: "#0f172a" },
            headerTintColor: LuzRD.primary,
            headerBackTitleVisible: false,
            headerBackTitle: "Atrás",
          } as any
        }
      />
      <SafeAreaView className="flex-1" edges={["bottom", "left", "right"]}>
        <ScrollView
          className="flex-1"
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
        >
          <View style={styles.hero}>
            <View style={styles.heroIconWrap}>
              <Ionicons name="bookmark" size={28} color={LuzRD.primary} />
            </View>
            <Text style={styles.heroTitle}>Zonas monitoreadas</Text>
            <Text style={styles.heroSubtitle}>
              Recibe notificaciones cuando se reporte un apagón en estas
              ubicaciones, incluso si no estás ahí.
            </Text>
          </View>

          {loading ? (
            <View style={styles.loaderWrap}>
              <ActivityIndicator color={LuzRD.primary} size="large" />
            </View>
          ) : zones.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons
                  name="location-outline"
                  size={40}
                  color={LuzRD.muted}
                />
              </View>
              <Text style={styles.emptyTitle}>Sin zonas guardadas</Text>
              <Text style={styles.emptyText}>
                Agrega una para monitorear tu casa, trabajo o cualquier lugar
                que te importe.
              </Text>
            </View>
          ) : (
            zones.map((zone) => {
              const isDefault = zone.id === defaultZoneId;
              return (
                <View key={zone.id} style={styles.zoneCard}>
                  <View style={styles.zoneCardLeft}>
                    <View
                      style={[
                        styles.zoneIconWrap,
                        zone.notify_enabled && styles.zoneIconWrapActive,
                      ]}
                    >
                      <Ionicons
                        name="location"
                        size={18}
                        color={
                          zone.notify_enabled ? LuzRD.success : LuzRD.muted
                        }
                      />
                    </View>
                    <View style={styles.zoneNameBlock}>
                      <Pressable onPress={() => startEditing(zone)}>
                        <Text style={styles.zoneName} numberOfLines={1}>
                          {zone.name}{" "}
                          <Ionicons
                            name="pencil"
                            size={11}
                            color={LuzRD.muted}
                          />
                        </Text>
                      </Pressable>
                      <View style={styles.zoneMeta}>
                        <View
                          style={[
                            styles.chip,
                            zone.notify_enabled && styles.chipActive,
                          ]}
                        >
                          <View
                            style={[
                              styles.chipDot,
                              zone.notify_enabled && styles.chipDotActive,
                            ]}
                          />
                          <Text
                            style={[
                              styles.chipText,
                              zone.notify_enabled && styles.chipTextActive,
                            ]}
                          >
                            {zone.notify_enabled
                              ? "Monitoreo activo"
                              : "Pausado"}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => toggleDefaultZone(zone.id)}
                          style={({ pressed }) => [
                            styles.defaultBtn,
                            isDefault && styles.defaultBtnActive,
                            pressed && { opacity: 0.9 },
                          ]}
                          hitSlop={8}
                        >
                          <Ionicons
                            name={isDefault ? "star" : "star-outline"}
                            size={14}
                            color={isDefault ? "#facc15" : "#e5e7eb"}
                            style={{ marginRight: 3 }}
                          />
                          <Text
                            style={[
                              styles.defaultBtnText,
                              isDefault && styles.defaultBtnTextActive,
                            ]}
                          >
                            {isDefault ? "Principal" : "Hacer principal"}
                          </Text>
                        </Pressable>
                      </View>
                      <Text style={styles.zoneHint}>
                        Toca el nombre para editar o mover el pin
                      </Text>
                    </View>
                  </View>
                  <View style={styles.zoneActions}>
                    <Switch
                      value={zone.notify_enabled}
                      onValueChange={() =>
                        toggleNotify(zone.id, zone.notify_enabled)
                      }
                      trackColor={{ false: "#334155", true: "#059669" }}
                      thumbColor="#f8fafc"
                    />
                    <Pressable
                      onPress={() => deleteZone(zone.id)}
                      style={styles.deleteBtn}
                      hitSlop={8}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={20}
                        color="#ef4444"
                      />
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}

          {zones.length < MAX_SAVED_ZONES && !loading && (
            <Pressable
              onPress={openNewZoneModal}
              style={({ pressed }) => [
                styles.addButton,
                pressed && styles.addButtonPressed,
              ]}
            >
              <Ionicons
                name="add-circle"
                size={24}
                color="#fff"
                style={styles.addButtonIcon}
              />
              <View style={styles.addButtonTextWrap}>
                <Text style={styles.addButtonTitle}>
                  Nueva Zona ({zones.length}/{MAX_SAVED_ZONES})
                </Text>
                <Text style={styles.addButtonHint}>
                  Hasta {MAX_SAVED_ZONES} zonas para alertas
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color="rgba(255,255,255,0.5)"
              />
            </Pressable>
          )}

          <View style={{ height: 80 }} />
        </ScrollView>
      </SafeAreaView>

      {/* Modal Nueva Zona / Editar Zona */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalRoot}>
          <SafeAreaView
            style={styles.modalSafe}
            edges={["bottom", "left", "right"]}
          >
            <View
              style={[
                styles.modalHeader,
                { paddingTop: Math.max(insets.top, 12) },
              ]}
            >
              <Pressable
                onPress={handleCloseModal}
                style={({ pressed }) => [
                  styles.modalHeaderBtn,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Ionicons name="close-circle" size={22} color={LuzRD.muted} />
                <Text style={styles.modalHeaderBtnText}>Cancelar</Text>
              </Pressable>
              <Text style={styles.modalTitle}>
                {editingZoneId ? "Editar Zona" : "Nueva Zona"}
              </Text>
              <Pressable
                onPress={saveZone}
                disabled={saving}
                style={({ pressed }) => [
                  styles.modalHeaderBtn,
                  pressed && !saving && { opacity: 0.8 },
                ]}
              >
                {saving ? (
                  <ActivityIndicator color={LuzRD.primary} size="small" />
                ) : (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Ionicons
                      name="checkmark-circle"
                      size={22}
                      color={LuzRD.primary}
                    />
                    <Text
                      style={[
                        styles.modalHeaderBtnText,
                        { color: LuzRD.primary },
                      ]}
                    >
                      Guardar
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>

            <View style={styles.modalTopControls}>
              <View style={styles.modalInputRow}>
                <Ionicons name="pricetag" size={16} color={LuzRD.primary} style={{ marginLeft: 12 }} />
                <TextInput
                  style={styles.modalInputCompact}
                  placeholder="Nombre de la zona (ej: Casa, San Isidro...)"
                  placeholderTextColor="#64748b"
                  value={newName}
                  onChangeText={setNewName}
                />
              </View>

              <View style={styles.searchRowCompact}>
                <View style={styles.searchInputContainerCompact}>
                  <Ionicons name="search" size={16} color="#94a3b8" style={{ marginLeft: 12 }} />
                  <TextInput
                    style={styles.searchInputCompact}
                    placeholder="Buscar barrio o dirección..."
                    placeholderTextColor="#64748b"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    onSubmitEditing={handleSearch}
                    returnKeyType="search"
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setSearchQuery("")}
                      hitSlop={10}
                      style={styles.clearSearchBtn}
                    >
                      <Ionicons name="close-circle" size={18} color="#94a3b8" />
                    </TouchableOpacity>
                  )}
                </View>
                <TouchableOpacity
                  onPress={handleSearch}
                  disabled={isSearching}
                  activeOpacity={0.7}
                  style={styles.searchBtnCompact}
                >
                  {isSearching ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="search" size={18} color="#fff" />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={loadCurrentLocationAsSelection}
                  disabled={isLoadingLocation}
                  activeOpacity={0.7}
                  style={styles.gpsBtnCompact}
                >
                  {isLoadingLocation ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="locate" size={18} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.mapWrapper}>
              <MapView
                ref={pickerMapRef}
                provider={PROVIDER_GOOGLE}
                style={StyleSheet.absoluteFill}
                initialRegion={initialRegion || DOMINICAN_REPUBLIC}
                onPress={(e) => {
                  const { latitude, longitude } = e.nativeEvent.coordinate;
                  placePin(latitude, longitude);
                }}
                onPoiClick={(e) => {
                  const { latitude, longitude } = e.nativeEvent.coordinate;
                  placePin(latitude, longitude);
                }}
                onLongPress={(e) => {
                  const { latitude, longitude } = e.nativeEvent.coordinate;
                  placePin(latitude, longitude);
                }}
                moveOnMarkerPress={false}
                toolbarEnabled={false}
                mapType="standard"
                customMapStyle={darkMapStyle}
                showsBuildings={false}
                showsUserLocation
                showsMyLocationButton={false}
              >
                {selectedCoords && (
                  <Marker
                    key={`selected-${selectedCoords.latitude.toFixed(5)}-${selectedCoords.longitude.toFixed(5)}`}
                    coordinate={selectedCoords}
                    pinColor={LuzRD.primary}
                    draggable
                    onDragEnd={(e) => {
                      const { latitude, longitude } = e.nativeEvent.coordinate;
                      placePin(latitude, longitude);
                    }}
                    anchor={{ x: 0.5, y: 1 }}
                  />
                )}
              </MapView>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={loadCurrentLocationAsSelection}
                disabled={isLoadingLocation}
                style={styles.locateButton}
              >
                <Ionicons name="locate" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingHorizontal: 24, paddingTop: 16 },
  hero: {
    alignItems: "center",
    marginBottom: 28,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(225, 29, 72, 0.12)",
    borderWidth: 2,
    borderColor: "rgba(225, 29, 72, 0.25)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  heroTitle: {
    color: "#f8fafc",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  heroSubtitle: {
    color: LuzRD.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    paddingHorizontal: 8,
  },
  loaderWrap: { marginTop: 48, alignItems: "center" },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
    backgroundColor: "#1e293b",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(51, 65, 85, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    color: "#f8fafc",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 8,
  },
  emptyText: {
    color: LuzRD.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  zoneCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1e293b",
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  zoneCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  zoneIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(51, 65, 85, 0.6)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  zoneIconWrapActive: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  zoneNameBlock: { flex: 1, minWidth: 0 },
  zoneName: {
    color: "#f8fafc",
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 4,
  },
  zoneMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: "rgba(51, 65, 85, 0.6)",
  },
  chipActive: { backgroundColor: "rgba(16, 185, 129, 0.15)" },
  chipDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: LuzRD.muted,
  },
  chipDotActive: { backgroundColor: LuzRD.success },
  chipText: { color: LuzRD.muted, fontSize: 11, fontWeight: "600" },
  chipTextActive: { color: LuzRD.success },
  zoneHint: { color: "#64748b", fontSize: 10, fontWeight: "500" },
  zoneActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  defaultBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.7)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.3)",
  },
  defaultBtnActive: {
    backgroundColor: "rgba(250, 204, 21, 0.18)",
    borderColor: "rgba(250, 204, 21, 0.7)",
  },
  defaultBtnText: {
    color: "#e5e7eb",
    fontSize: 11,
    fontWeight: "600",
  },
  defaultBtnTextActive: {
    color: "#facc15",
  },
  deleteBtn: { padding: 8 },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: LuzRD.primary,
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  addButtonPressed: { opacity: 0.9 },
  addButtonIcon: { marginRight: 12 },
  addButtonTextWrap: { flex: 1 },
  addButtonTitle: { color: "#fff", fontSize: 17, fontWeight: "800" },
  addButtonHint: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 12,
    marginTop: 2,
  },
  // Modal Nueva Zona
  modalRoot: { flex: 1, backgroundColor: "#0f172a" },
  modalSafe: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: LuzRD.border,
    backgroundColor: "#1e293b",
  },
  modalHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  modalHeaderBtnText: { color: LuzRD.muted, fontSize: 15, fontWeight: "600" },
  modalTitle: { color: "#f8fafc", fontSize: 18, fontWeight: "900" },
  modalTopControls: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: "#0f172a",
    gap: 8,
  },
  modalInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: LuzRD.border,
    paddingRight: 12,
  },
  modalInputCompact: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    color: "#f8fafc",
    fontSize: 15,
    fontWeight: "600",
  },
  searchRowCompact: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  searchInputContainerCompact: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1e293b",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: LuzRD.border,
    paddingRight: 8,
  },
  searchInputCompact: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    color: "#f8fafc",
    fontSize: 14,
    fontWeight: "500",
  },
  clearSearchBtn: {
    paddingHorizontal: 4,
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnCompact: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: LuzRD.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(225, 29, 72, 0.4)",
  },
  gpsBtnCompact: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  mapWrapper: {
    flex: 1,
    minHeight: 260,
    marginHorizontal: 16,
    marginBottom: 16,
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: LuzRD.border,
    backgroundColor: "#1e293b",
  },
  locateButton: {
    position: "absolute",
    bottom: 16,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    borderWidth: 1,
    borderColor: LuzRD.border,
    alignItems: "center",
    justifyContent: "center",
  },
});
