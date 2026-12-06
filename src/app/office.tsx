import { StyleSheet, Text, View } from 'react-native';

import { space, type, useTheme } from '@/theme';

// Placeholder route so Settings can link here. The MapLibre screen arrives in Phase 4.
export default function OfficeScreen() {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <Text style={[type.label, { color: colors.text }]}>Map coming in the next phase</Text>
      <Text style={[type.caption, styles.center, { color: colors.textSubtle }]}>
        You’ll pick your office on a map and set the zone radius here.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.xl },
  center: { textAlign: 'center' },
});
