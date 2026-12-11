import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import {
  formatWidgetAgo,
  type MiZonaWidgetSnapshot,
  visualsForKind,
} from '@/services/miZonaWidget';

export function renderMiZonaWidget(snapshot: MiZonaWidgetSnapshot) {
  const v = visualsForKind(snapshot.kind);
  const ago = formatWidgetAgo(snapshot.updatedAt);
  const reportUri = `luzrdapp://widget-action?status=${snapshot.actionIntent}`;

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: v.cardBg,
        borderRadius: 22,
        padding: 14,
        borderWidth: 1,
        borderColor: '#1e293b',
      }}
      clickAction="OPEN_APP"
      accessibilityLabel={`LuzRD Mi zona. ${snapshot.title}. ${snapshot.subtitle}`}
    >
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <TextWidget
          text="LuzRD · Mi zona"
          style={{
            fontSize: 11,
            fontWeight: '700',
            color: '#94a3b8',
            letterSpacing: 0.3,
          }}
        />
        <TextWidget
          text={ago}
          style={{
            fontSize: 10,
            fontWeight: '600',
            color: '#64748b',
          }}
          clickAction="REFRESH"
          accessibilityLabel="Actualizar widget"
        />
      </FlexWidget>

      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          flexGap: 10,
          marginTop: 6,
        }}
      >
        <FlexWidget
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: v.statusDot,
          }}
        />
        <FlexWidget
          style={{
            flex: 1,
            flexDirection: 'column',
            flexGap: 2,
          }}
        >
          <TextWidget
            text={snapshot.title}
            maxLines={1}
            truncate="END"
            style={{
              fontSize: 17,
              fontWeight: '900',
              color: '#f8fafc',
            }}
          />
          <TextWidget
            text={snapshot.subtitle}
            maxLines={2}
            truncate="END"
            style={{
              fontSize: 11,
              fontWeight: '500',
              color: '#94a3b8',
            }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 10,
        }}
      >
        <FlexWidget style={{ flex: 1, marginRight: 8 }}>
          <TextWidget
            text={snapshot.zoneLabel}
            maxLines={1}
            truncate="END"
            style={{
              fontSize: 11,
              fontWeight: '600',
              color: v.accent,
            }}
          />
        </FlexWidget>
        <FlexWidget
          style={{
            backgroundColor: v.buttonBg,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderWidth: snapshot.actionIntent === 'CON_LUZ' ? 1 : 0,
            borderColor: '#10b981',
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: reportUri }}
          accessibilityLabel={snapshot.actionLabel}
        >
          <TextWidget
            text={snapshot.actionLabel}
            style={{
              fontSize: 13,
              fontWeight: '900',
              color: v.buttonFg,
              textAlign: 'center',
            }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
