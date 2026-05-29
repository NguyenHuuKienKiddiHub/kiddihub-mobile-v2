import { View, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
// TODO(spec 009): LiveKitRoom + controls + audio session. Fullscreen modal (configured in
// the root _layout Stack.Screen). Replaces CallScreen.

export default function CallScreen() {
  const { callId, role } = useLocalSearchParams<{ callId: string; role?: string }>();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' }}>
      <Text style={{ color: '#fff' }}>Call {callId} ({role ?? 'callee'}) — see specs/009</Text>
    </View>
  );
}
