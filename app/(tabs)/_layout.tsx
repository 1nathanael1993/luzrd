import React from 'react';
import { View, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LuzRD } from '@/constants/Colors';

/**
 * Indicador visual premium para la pestaña activa
 */
const TabIndicator = ({ focused }: { focused: boolean }) => (
  <View
    style={{
      height: 3,
      width: 20,
      backgroundColor: focused ? LuzRD.primary : 'transparent',
      borderRadius: 2,
      position: 'absolute',
      top: -12,
    }}
  />
);

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        // Sin `lazy`: cada tab monta al abrirse (default de React Navigation).
        // No montar Inicio y Avisos a la vez evita dos MapView en el arranque.
        // Si algún día molesta el parpadeo al cambiar de tab, la herramienta
        // correcta es navigation.preload() sobre esa tab, no carga anticipada global.
        tabBarActiveTintColor: '#ffffff',
        tabBarInactiveTintColor: LuzRD.muted,
        tabBarStyle: {
          backgroundColor: LuzRD.surface,
          borderTopColor: LuzRD.border,
          borderTopWidth: 1.5,
          height: Platform.OS === 'android' ? 65 + insets.bottom : 85,
          paddingBottom: Platform.OS === 'android' ? insets.bottom + 12 : 30,
          paddingTop: 12,
          // Fondo sólido con sutil elevación
          elevation: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.2,
          shadowRadius: 10,
        },
        tabBarLabelStyle: {
          fontWeight: '700',
          fontSize: 11,
          marginTop: 2,
        },
        headerShown: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center' }}>
              <TabIndicator focused={focused} />
              <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="maintenances"
        options={{
          title: 'Avisos',
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center' }}>
              <TabIndicator focused={focused} />
              <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={24} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: 'Comunidad',
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center' }}>
              <TabIndicator focused={focused} />
              <Ionicons name={focused ? 'chatbubbles' : 'chatbubbles-outline'} size={24} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="two"
        options={{
          title: 'Más',
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center' }}>
              <TabIndicator focused={focused} />
              <Ionicons name={focused ? 'grid' : 'grid-outline'} size={24} color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
