import { ClipboardList, Pencil, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { checkAt, nextCheck, NOTE_LIMIT, results, type CareChange, type CareEntry, type Result } from "../lib/care-log";
import { newLocalId } from "../lib/local-id";
import { saveCareChange } from "../lib/plant-store-io";
import { useTheme } from "../lib/theme-io";
import { Disclosure } from "./Disclosure";
import { IconLabel } from "./IconLabel";

type Editor = { mode: "add" } | { mode: "edit" | "observe"; entry: CareEntry };
type Props = { plantId: string; entries: CareEntry[]; onChanged: () => void };

function date(value: string | number) {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function checkLabel(at: number) {
  return at <= Date.now() ? "Follow-up due" : "Check back " + date(at);
}

export function CareLog({ plantId, entries, onChanged }: Props) {
  const { t } = useTheme();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [saving, setSaving] = useState(false);
  const next = nextCheck(entries);
  const summary = next !== undefined ? checkLabel(next)
    : entries.length ? "All actions followed up" : "Log an action";

  async function save(change: CareChange) {
    if (saving) return;
    setSaving(true);
    try {
      await saveCareChange(plantId, change);
      setEditor(null);
      onChanged();
    } catch {
      Alert.alert("Could not update the care log", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(entry: CareEntry) {
    Alert.alert("Delete this care entry?", entry.action, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => save({ type: "delete", id: entry.id }) },
    ]);
  }

  return (
    <Disclosure title="Care log" icon={ClipboardList} summary={summary}>
      <Pressable accessibilityRole="button" style={[styles.button, { backgroundColor: t.tint }]}
        onPress={() => setEditor({ mode: "add" })}>
        <IconLabel icon={Plus} size={17} style={[styles.label, { color: t.green }]}>Log care</IconLabel>
      </Pressable>
      {entries.map((entry) => (
        <View key={entry.id} style={[styles.entry, { borderColor: t.border }]}>
          <View style={styles.row}>
            <Text style={[styles.flex, styles.meta, { color: t.sub }]}>{date(entry.createdAt)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Edit action" style={styles.icon}
              onPress={() => setEditor({ mode: "edit", entry })}><Pencil size={17} color={t.sub} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Delete care entry" style={styles.icon}
              onPress={() => confirmDelete(entry)}><Trash2 size={17} color={t.sub} /></Pressable>
          </View>
          <Text style={[styles.label, { color: t.text }]}>{entry.action}</Text>
          {entry.followUp ? (
            <>
              <View style={styles.row}>
                <Text style={[styles.flex, styles.meta, { color: t.sub }]}>
                  Your observation · {date(entry.followUp.recordedAt)}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Edit observation" style={styles.icon}
                  onPress={() => setEditor({ mode: "observe", entry })}><Pencil size={17} color={t.sub} /></Pressable>
              </View>
              <Text style={[styles.body, { color: t.text }]}>
                <Text style={styles.label}>{results[entry.followUp.result]}: </Text>{entry.followUp.note}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.meta, { color: t.sub }]}>{checkLabel(checkAt(entry))}</Text>
              <Pressable accessibilityRole="button" style={[styles.button, { backgroundColor: t.tint }]}
                onPress={() => setEditor({ mode: "observe", entry })}>
                <Text style={[styles.label, { color: t.green }]}>Add follow-up</Text>
              </Pressable>
            </>
          )}
        </View>
      ))}
      {editor && <CareEditor editor={editor} saving={saving} onSave={save} onCancel={() => setEditor(null)} />}
    </Disclosure>
  );
}

function CareEditor({ editor, onSave, onCancel, saving }: {
  editor: Editor; onSave: (change: CareChange) => void; onCancel: () => void; saving: boolean;
}) {
  const { t } = useTheme();
  const observe = editor.mode === "observe";
  const [result, setResult] = useState(observe ? editor.entry.followUp?.result : undefined);
  const [note, setNote] = useState(editor.mode === "add" ? "" : editor.mode === "edit"
    ? editor.entry.action : editor.entry.followUp?.note ?? "");
  const disabled = saving || !note.trim() || (observe && !result);

  function submit() {
    if (disabled) return;
    if (editor.mode === "add") onSave({ type: "add", id: newLocalId(Date.now(), Math.random()), action: note });
    else if (editor.mode === "edit") onSave({ type: "edit", id: editor.entry.id, action: note });
    else if (result) onSave({ type: "observe", id: editor.entry.id, result, note });
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={saving ? undefined : onCancel}>
      <KeyboardAvoidingView behavior="padding" style={styles.shade}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.center}>
          <View style={[styles.dialog, { backgroundColor: t.card }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: t.text }]}>
              {observe ? "Follow-up" : editor.mode === "add" ? "Log care" : "Edit action"}
            </Text>
            {observe && (
              <>
                <Text style={[styles.body, { color: t.sub }]}>{editor.entry.action} · {date(editor.entry.createdAt)}</Text>
                <Text style={[styles.label, { color: t.text }]}>What changed?</Text>
                <View style={styles.choices} accessibilityRole="radiogroup">
                  {(Object.keys(results) as Result[]).map((key) => (
                    <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: key === result }}
                      style={[styles.button, styles.option, { backgroundColor: key === result ? t.green : t.canvas }]}
                      onPress={() => setResult(key)}>
                      <Text style={[styles.label, { color: key === result ? t.onGreen : t.text }]}>{results[key]}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            <Text style={[styles.label, { color: t.text }]}>{observe ? "What did you notice?" : "What did you do?"}</Text>
            <TextInput
              accessibilityLabel={observe ? "Observation" : "Care action"} multiline maxLength={NOTE_LIMIT}
              value={note} onChangeText={setNote} placeholderTextColor={t.sub}
              placeholder={observe ? "Two new leaves, old spots remain" : "Moved to morning sun"}
              style={[styles.input, styles.body, { backgroundColor: t.canvas, borderColor: t.border, color: t.text }]}
            />
            <View style={styles.row}>
              <Pressable accessibilityRole="button" style={[styles.button, styles.flex]} disabled={saving} onPress={onCancel}>
                <Text style={[styles.label, { color: t.sub }]}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }}
                style={[styles.button, styles.flex, { backgroundColor: t.green, opacity: disabled ? 0.45 : 1 }]} onPress={submit}>
                <Text style={[styles.label, { color: t.onGreen }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  entry: { borderTopWidth: StyleSheet.hairlineWidth, gap: 7 },
  row: { flexDirection: "row", alignItems: "center" },
  icon: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  button: { minHeight: 46, padding: 10, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  title: { fontSize: 20, fontWeight: "700" },
  label: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 13 },
  body: { fontSize: 15, lineHeight: 22 },
  shade: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  center: { flexGrow: 1, padding: 20, justifyContent: "center", alignItems: "center" },
  dialog: { width: "100%", maxWidth: 460, borderRadius: 8, padding: 20, gap: 14 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: { flexBasis: "45%", flexGrow: 1 },
  input: { minHeight: 92, maxHeight: 165, borderWidth: 1, borderRadius: 8, padding: 12, textAlignVertical: "top" },
});
