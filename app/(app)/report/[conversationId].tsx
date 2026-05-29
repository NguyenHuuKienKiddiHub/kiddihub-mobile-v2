import { View, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
// TODO(spec 013): report form (react-hook-form + zod). Replaces ReportScreen.

export default function ReportScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>Report {conversationId} — see specs/013</Text>
    </View>
  );
}
