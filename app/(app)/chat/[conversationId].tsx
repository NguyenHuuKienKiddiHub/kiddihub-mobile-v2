import { View, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
// TODO(spec 006): GiftedChat-based detail (useMessages infinite query + useSendMessage +
// useSocketChat). Shared by parent + consultant (nodeType param). Replaces ChatScreen.

export default function ChatScreen() {
  const { conversationId, nodeType } = useLocalSearchParams<{
    conversationId: string;
    nodeType?: string;
  }>();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>Chat {conversationId} ({nodeType ?? 'schools'}) — see specs/006</Text>
    </View>
  );
}
