import { MessagesSquare, Scissors } from "lucide-react-native";
// The two on-device tools that act on one plant rather than on one photo:
// F38 "Ask about this plant" and F23 "Where to prune". Both open as modals over
// the plant detail screen, and both own their own state — the detail screen
// only tells them which plant it is showing.
//
// Grouped in one component so the detail screen (already the longest in the
// app) gains a row and two lines rather than two flows.

import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { RADIUS, type Tokens } from "../lib/theme";
import { PlantChatScreen } from "../screens/PlantChatScreen";
import { PruneScreen } from "../screens/PruneScreen";

interface PlantInput {
  id: string;
  name: string;
  plant_type: string;
  species: string | null;
  cultivar: string | null;
  zip_code?: string | null;
}

interface Props {
  plant: PlantInput;
  t: Tokens;
  /** A pruning plan was stored — the detail screen may want to reload. */
  onChanged?: () => void;
}

export function PlantToolsCard({ plant, t, onChanged }: Props) {
  const [asking, setAsking] = useState(false);
  const [pruning, setPruning] = useState(false);

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ask a question about ${plant.name}`}
        onPress={() => setAsking(true)}
        style={[styles.tool, { borderColor: t.border, backgroundColor: t.card }]}
      >
        <View style={[styles.toolIcon, { backgroundColor: t.tint }]}>
          <MessagesSquare size={21} color={t.green} />
        </View>
        <Text style={[styles.label, { color: t.text }]}>Ask about it</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Show where to prune ${plant.name}`}
        onPress={() => setPruning(true)}
        style={[styles.tool, { borderColor: t.border, backgroundColor: t.card }]}
      >
        <View style={[styles.toolIcon, { backgroundColor: t.tint }]}>
          <Scissors size={21} color={t.green} />
        </View>
        <Text style={[styles.label, { color: t.text }]}>Where to prune</Text>
      </Pressable>

      <Modal visible={asking} animationType="slide" onRequestClose={() => setAsking(false)}>
        <PlantChatScreen plantId={plant.id} plantName={plant.name} onClose={() => setAsking(false)} />
      </Modal>
      <Modal visible={pruning} animationType="slide" onRequestClose={() => setPruning(false)}>
        <PruneScreen plant={plant} onClose={() => setPruning(false)} onChanged={onChanged} />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 10 },
  tool: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 58,
    justifyContent: "center",
  },
  toolIcon: { padding: 5, borderRadius: 8 },
  label: { flexShrink: 1, fontSize: 14, fontWeight: "600" },
});
