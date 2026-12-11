import React, { useMemo } from 'react';
import { Polygon } from 'react-native-maps';
import { OUTAGE_STATES } from '@/constants/OutageStates';
import { getH3CellBoundaryCoordinates } from '@/lib/h3-grid';

export type H3HexagonVariant = 'outage' | 'user';

interface H3HexagonProps {
  h3Index: string;
  status: string;
  /** 'user' = celda del usuario con apagón/pendiente; 'outage' = hex de apagón del viewport */
  variant?: H3HexagonVariant;
  /** Desplaza el hexágono para centrarlo en el GPS del usuario (solo variant user). */
  centerOn?: { latitude: number; longitude: number } | null;
}

/**
 * Renderiza un hexágono H3 en el mapa calculando los vértices en el cliente.
 */
export const H3Hexagon = React.memo(
  ({ h3Index, status, variant = 'outage', centerOn = null }: H3HexagonProps) => {
    const vertices = useMemo(() => {
      try {
        const anchor =
          variant === 'user' && centerOn ? centerOn : null;
        return getH3CellBoundaryCoordinates(h3Index, anchor);
      } catch (e) {
        console.error('Error calculando vértices H3:', e);
        return [];
      }
    }, [h3Index, variant, centerOn?.latitude, centerOn?.longitude]);

    const colors = useMemo(() => {
      if (variant === 'user') {
        // Un solo hexágono: borde y relleno del mismo estado (evita efecto rojo+azul)
        if (status === 'ACTIVE' || status === 'OUTAGE') {
          return {
            fill: 'rgba(239, 68, 68, 0.4)',
            stroke: 'rgba(225, 29, 72, 0.95)',
            strokeWidth: 3,
          };
        }
        if (status === 'UNSTABLE') {
          return {
            fill: 'rgba(234, 179, 8, 0.4)', // Amarillo/Oro
            stroke: 'rgba(234, 179, 8, 0.95)',
            strokeWidth: 3,
          };
        }
        if (status === 'SERVICE_CONFLICT') {
          return {
            fill: 'rgba(249, 115, 22, 0.4)', // Naranja/Ambar
            stroke: 'rgba(249, 115, 22, 0.95)',
            strokeWidth: 3,
          };
        }
        if (status === 'RESOLVING') {
          return {
            fill: 'rgba(59, 130, 246, 0.35)',
            stroke: 'rgba(59, 130, 246, 0.95)',
            strokeWidth: 3,
          };
        }
        if (status === 'RESTORED') {
          return {
            fill: 'rgba(16, 185, 129, 0.4)',
            stroke: 'rgba(16, 185, 129, 0.95)',
            strokeWidth: 3,
          };
        }
        // Pendiente: 1 reporte tuyo, esperando vecino (cian/azul cielo)
        if (status === 'PENDING') {
          return {
            fill: 'rgba(14, 165, 233, 0.3)',
            stroke: 'rgba(14, 165, 233, 0.95)',
            strokeWidth: 3,
          };
        }
        // STABLE genérico (fallback)
        return {
          fill: 'rgba(14, 165, 233, 0.25)',
          stroke: 'rgba(14, 165, 233, 0.95)',
          strokeWidth: 3,
        };
      }

      // Público: reporte solitario (PENDING) — cian, NO es colmena confirmada
      if (status === 'PENDING') {
        return {
          fill: 'rgba(14, 165, 233, 0.3)',
          stroke: 'rgba(14, 165, 233, 0.95)',
          strokeWidth: 2,
        };
      }

      if (status === 'SERVICE_CONFLICT') {
        return {
          fill: 'rgba(249, 115, 22, 0.4)',
          stroke: 'rgba(249, 115, 22, 0.8)',
          strokeWidth: 2,
        };
      }

      if (status === 'UNSTABLE') {
        return {
          fill: 'rgba(234, 179, 8, 0.4)',
          stroke: 'rgba(234, 179, 8, 0.8)',
          strokeWidth: 2,
        };
      }

      // @ts-ignore
      const config = OUTAGE_STATES[status] || { color: '#64748b' };
      const baseColor = config.color;

      return {
        fill: `${baseColor}44`,
        stroke: `${baseColor}CC`,
        strokeWidth: 2,
      };
    }, [status, variant]);

    if (vertices.length === 0) return null;

    return (
      <Polygon
        coordinates={vertices}
        fillColor={colors.fill}
        strokeColor={colors.stroke}
        strokeWidth={colors.strokeWidth}
        tappable={false}
        zIndex={variant === 'user' ? 2 : 1}
      />
    );
  },
);
