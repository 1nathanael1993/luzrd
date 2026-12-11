# Light Devil (minijuego LuzRD)

Plataformas 2D **aisladas** del mapa, reportes y ranking. 50 niveles con mecánicas únicas y humor dominicano.

## Capítulos y Mecánicas (50 Niveles)

1. **Capítulo 1 (1–15): La Red Eléctrica** — Saltos básicos, chispas, puertas que corren (`runsAwayOnApproach`), apagones totales (`blackout`), interruptores trol (`switch`), breakers que se desploman (`fallsOnTouch`), controles invertidos (`invert_controls`), chispas sorpresa.
2. **Capítulo 2 (16–25): Baterías y Fusibles** — Baterías de camión / trampolines (`bounce_pad`), pisos fantasma (`ghost`), recolección de fusibles (`fuse`) para desbloquear la salida (`requiresFuses`).
3. **Capítulo 3 (26–35): El Vaivén y Maquinaria** — Tendido eléctrico móvil (`moving` horizontal y vertical), chispas patrulleras, puertas rodantes, plataformas intermitentes / parpadeantes (`blinking`).
4. **Capítulo 4 (36–45): Fenómenos Atmosféricos y Gravedad** — Tormentas con viento (`wind`), bajo voltaje / baja gravedad (`gravityScale: 0.52`), sobretensión pesada (`gravityScale: 1.35`), puertas triples falsas, flechas engañosas.
5. **Capítulo 5 (46–50): El Colapso y La Luz Definitiva** — Circuitos 24 horas combinados, carreras contra pisos que colapsan, laberintos oscuros y la gran prueba final (Nivel 50).

## Estructura

- `levels/` — `level-01.ts` … `level-15.ts`, `chapter-02.ts` (16–25), `chapter-03.ts` (26–35), `chapter-04.ts` (36–45), `chapter-05.ts` (46–50), `index.ts`.
- `physics.ts` — AABB, gravedad escalable, viento, aceleración, fricción instantánea, squash & stretch.
- `hooks/useLightDevilGame.ts` — Bucle a 60fps con RAF, plataformas móviles, parpadeo, trampolines, fusibles, pantalla temblorosa (*screen shake*), partículas de vidrio y frases dominicanas al morir.
- `components/` — HUD con vidas tipo bombillo, ControlPad con multitouch real, LevelView escalado, GameOverModal, WinModal, FallbackAdOverlay.
- `ads/rewardedAd.ts` — AdMob para builds nativos + overlay de 5s para Expo Go.
- `medals/` — 17 medallas locales coleccionables (AsyncStorage). No tocan el ranking.

## Medallas Criollas

- **Primer paso** (Nivel 1)
- **No me electrocuté** (Nivel 2)
- **Atrapa la puerta** (Nivel 3)
- **Apagón en Los Mina** (Nivel 4)
- **Sobreviví al interruptor** (Nivel 5 sin tocar switch)
- **Pies ligeros** (Nivel 6)
- **Esa no era la salida** (Nivel 7)
- **Electricista con experiencia** (Nivel 8)
- **Salto de batería** (Nivel 16)
- **Cazador de fusibles** (Nivel 25)
- **Medio Tendido (25/50)** (Nivel 25)
- **Maestro del vaivén** (Nivel 31)
- **Contra viento y marea** (Nivel 36)
- **¡PRESIDENTE DE LA CDEEE!** (Completar los 50 niveles)
- **Bombillo intacto** (Pasar nivel sin morir)
- **¡Se fue la luz!** (Primer game over)
- **Inversor prestado** (Continuar con anuncio)
