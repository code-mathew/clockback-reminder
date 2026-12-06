import { StyleSheet, Text, View } from 'react-native';

// Phase 1 placeholder. The real Home screen arrives in Phase 6.
export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Clock-Back</Text>
      <Text style={styles.body}>Scaffold is running.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 24, fontWeight: '600' },
  body: { opacity: 0.7 },
});
