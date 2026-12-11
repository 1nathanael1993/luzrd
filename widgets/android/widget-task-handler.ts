import type { WidgetRepresentation, WidgetTaskHandler } from 'react-native-android-widget';
import {
  MI_ZONA_WIDGET_NAME,
  pushMiZonaWidgetUpdate,
  readMiZonaSnapshot,
  refreshMiZonaSnapshotFromServer,
} from '@/services/miZonaWidget';
import { renderMiZonaWidget } from './MiZonaWidget';

async function renderCurrent(
  renderWidget: (widget: WidgetRepresentation) => void,
  preferFresh: boolean,
) {
  const snapshot = preferFresh
    ? await refreshMiZonaSnapshotFromServer()
    : await readMiZonaSnapshot();
  renderWidget(renderMiZonaWidget(snapshot));
}

export const widgetTaskHandler: WidgetTaskHandler = async ({
  widgetInfo,
  widgetAction,
  clickAction,
  renderWidget,
}) => {
  if (widgetInfo.widgetName !== MI_ZONA_WIDGET_NAME) return;

  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      await renderCurrent(renderWidget, true);
      break;
    case 'WIDGET_DELETED':
      break;
    case 'WIDGET_CLICK':
      if (clickAction === 'REFRESH') {
        const snap = await refreshMiZonaSnapshotFromServer();
        renderWidget(renderMiZonaWidget(snap));
        await pushMiZonaWidgetUpdate(snap);
      } else {
        await renderCurrent(renderWidget, false);
      }
      break;
    default:
      break;
  }
};
