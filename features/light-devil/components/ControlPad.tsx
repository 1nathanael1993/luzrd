import React, { useRef, useState } from 'react';
import { View, StyleSheet, type GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

interface ControlPadProps {
  onLeftIn: (v: boolean) => void;
  onRightIn: (v: boolean) => void;
  onJumpIn: (v: boolean) => void;
  disabled?: boolean;
  controlsInverted?: boolean;
}

type BtnId = 'left' | 'right' | 'jump';
type Box = { x: number; y: number; w: number; h: number };

const HIT_PAD = 20;

function contains(box: Box | null, pageX: number, pageY: number): boolean {
  if (!box) return false;
  return (
    pageX >= box.x - HIT_PAD &&
    pageX <= box.x + box.w + HIT_PAD &&
    pageY >= box.y - HIT_PAD &&
    pageY <= box.y + box.h + HIT_PAD
  );
}

export function ControlPad({
  onLeftIn,
  onRightIn,
  onJumpIn,
  disabled,
  controlsInverted,
}: ControlPadProps) {
  const leftRef = useRef<View>(null);
  const rightRef = useRef<View>(null);
  const jumpRef = useRef<View>(null);
  const boxes = useRef<Record<BtnId, Box | null>>({ left: null, right: null, jump: null });
  const fingers = useRef(new Map<string, { x: number; y: number }>());
  const held = useRef({ left: false, right: false, jump: false });
  const [pressed, setPressed] = useState({ left: false, right: false, jump: false });

  const measureBtn = (id: BtnId, ref: React.RefObject<View | null>) => {
    ref.current?.measureInWindow((x, y, w, h) => {
      boxes.current[id] = { x, y, w, h };
    });
  };

  const emit = (next: { left: boolean; right: boolean; jump: boolean }) => {
    const prev = held.current;
    if (prev.left !== next.left) onLeftIn(next.left);
    if (prev.right !== next.right) onRightIn(next.right);
    if (prev.jump !== next.jump) onJumpIn(next.jump);
    if (prev.left !== next.left || prev.right !== next.right || prev.jump !== next.jump) {
      held.current = next;
      setPressed(next);
    }
  };

  const recompute = () => {
    if (disabled) {
      emit({ left: false, right: false, jump: false });
      return;
    }
    let left = false;
    let right = false;
    let jump = false;
    fingers.current.forEach((p) => {
      if (contains(boxes.current.left, p.x, p.y)) left = true;
      if (contains(boxes.current.right, p.x, p.y)) right = true;
      if (contains(boxes.current.jump, p.x, p.y)) jump = true;
    });
    emit({ left, right, jump });
  };

  const onTouchStart = (e: GestureResponderEvent) => {
    measureBtn('left', leftRef);
    measureBtn('right', rightRef);
    measureBtn('jump', jumpRef);
    for (const t of e.nativeEvent.changedTouches) {
      fingers.current.set(String(t.identifier), { x: t.pageX, y: t.pageY });
    }
    recompute();
  };

  const onTouchMove = (e: GestureResponderEvent) => {
    for (const t of e.nativeEvent.changedTouches) {
      fingers.current.set(String(t.identifier), { x: t.pageX, y: t.pageY });
    }
    recompute();
  };

  const onTouchEnd = (e: GestureResponderEvent) => {
    for (const t of e.nativeEvent.changedTouches) {
      fingers.current.delete(String(t.identifier));
    }
    recompute();
  };

  return (
    <View
      style={styles.row}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      <View style={styles.moveCluster} pointerEvents="none">
        <View
          ref={leftRef}
          onLayout={() => measureBtn('left', leftRef)}
          style={[pressed.left && styles.down]}
        >
          <LinearGradient
            colors={
              controlsInverted ? ['#4c0519', '#1c1917'] : ['#1e293b', '#020617']
            }
            style={[styles.sideBtn, controlsInverted && styles.sideBtnInverted]}
          >
            <Ionicons
              name={controlsInverted ? 'arrow-forward' : 'arrow-back'}
              size={30}
              color={controlsInverted ? '#fb7185' : '#fde68a'}
            />
          </LinearGradient>
        </View>
        <View
          ref={rightRef}
          onLayout={() => measureBtn('right', rightRef)}
          style={[pressed.right && styles.down]}
        >
          <LinearGradient
            colors={
              controlsInverted ? ['#4c0519', '#1c1917'] : ['#1e293b', '#020617']
            }
            style={[styles.sideBtn, controlsInverted && styles.sideBtnInverted]}
          >
            <Ionicons
              name={controlsInverted ? 'arrow-back' : 'arrow-forward'}
              size={30}
              color={controlsInverted ? '#fb7185' : '#fde68a'}
            />
          </LinearGradient>
        </View>
      </View>

      <View
        ref={jumpRef}
        pointerEvents="none"
        onLayout={() => measureBtn('jump', jumpRef)}
        style={[pressed.jump && styles.down]}
      >
        <LinearGradient colors={['#fde047', '#eab308', '#a16207']} style={styles.jumpBtn}>
          <Ionicons name="arrow-up" size={36} color="#1c1917" />
        </LinearGradient>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 12,
  },
  moveCluster: {
    flexDirection: 'row',
    gap: 12,
  },
  sideBtn: {
    width: 76,
    height: 76,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(253, 224, 71, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideBtnInverted: {
    borderColor: '#f43f5e',
    backgroundColor: 'rgba(225, 29, 72, 0.15)',
  },
  jumpBtn: {
    width: 92,
    height: 92,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 251, 235, 0.45)',
  },
  down: { opacity: 0.72, transform: [{ scale: 0.94 }] },
});
