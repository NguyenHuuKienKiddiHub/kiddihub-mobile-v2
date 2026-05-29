import { View, Text } from 'react-native';
import { Link } from 'expo-router';

export default function NotFound() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <Text>Không tìm thấy trang.</Text>
      <Link href="/(app)/home">Về trang chủ</Link>
    </View>
  );
}
