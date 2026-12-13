import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from "react-native";

interface Props {
  icon: LucideIcon;
  children: ReactNode;
  style: StyleProp<TextStyle>;
  size?: number;
  numberOfLines?: number;
}

/** Keep the SVG outside the native text run so only the label wraps. */
export function IconLabel({ icon: Icon, children, style, size = 18, numberOfLines }: Props) {
  return (
    <View style={styles.row}>
      <Icon accessible={false} size={size} color={StyleSheet.flatten(style)?.color} />
      <Text style={[styles.text, style]} numberOfLines={numberOfLines}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", flexShrink: 1, gap: 7 },
  text: { flexShrink: 1 },
});
