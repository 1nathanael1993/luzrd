/**
 * Widget de pantalla de inicio (iOS) - LuzRD
 * Muestra "¡SE FUE!" y al tocar abre la app con luzrdapp://report
 * Requiere development build (no Expo Go). Actualizar con LuzRDReportWidget.updateSnapshot({})
 */
import { Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle } from '@expo/ui/swift-ui/modifiers';
import { createWidget, WidgetBase } from 'expo-widgets';

type LuzRDReportWidgetProps = {
  label?: string;
};

const LuzRDReportWidget = (props: WidgetBase<LuzRDReportWidgetProps>) => {
  'widget';
  return (
    <VStack>
      <Text
        modifiers={[
          font({ weight: 'bold', size: 18 }),
          foregroundStyle('#ffffff'),
        ]}
      >
        {props.label ?? '¡SE FUE!'}
      </Text>
      <Text modifiers={[font({ size: 12 }), foregroundStyle('#94a3b8')]}>
        Toca para reportar
      </Text>
    </VStack>
  );
};

const LuzRDReport = createWidget('LuzRDReport', LuzRDReportWidget);
export default LuzRDReport;
