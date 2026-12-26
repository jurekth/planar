import { personContent, type PersonContent } from "@newfront/domain";
import { useBirthdayDraft } from "@newfront/data/people";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Checkbox, Field, Problem } from "../../components/controls";
import { DatePicker } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { Text } from "../../components/text";

export function PersonEditor({
  content,
  onSave,
  ...props
}: Omit<
  Parameters<typeof Editor>[0],
  "title" | "children" | "onSubmit" | "disabled"
> & {
  /** Null for a new person. */
  content: PersonContent | null;
  onSave: (content: PersonContent) => void;
}) {
  const [name, setName] = useState(content?.name ?? "");
  const [phone, setPhone] = useState(content?.phone ?? "");
  const [email, setEmail] = useState(content?.email ?? "");
  const [notes, setNotes] = useState(content?.notes ?? "");
  /** The email was tried and isn't one. */
  const [wrong, setWrong] = useState(false);
  const { birthday, yearKnown, toggleYear, picker } = useBirthdayDraft(
    content?.birthday,
  );
  return (
    <Editor
      {...props}
      title={content ? "Edit person" : "Add person"}
      disabled={!name.trim()}
      onSubmit={() => {
        const address = email.trim();
        if (!personContent.shape.email.safeParse(address).success)
          return setWrong(true);
        onSave({
          name: name.trim(),
          birthday,
          phone: phone.trim(),
          email: address,
          notes: notes.trim(),
        });
      }}
    >
      <Field
        accessibilityLabel="Name"
        placeholder="Name"
        autoFocus={!content}
        autoCapitalize="words"
        autoComplete="off"
        maxLength={100}
        value={name}
        onChangeText={setName}
      />
      <View style={styles.birthday}>
        <Text style={styles.fill}>Birthday</Text>
        <DatePicker label="Birthday" {...picker} />
        <View style={styles.year}>
          <Checkbox
            label="No year"
            checked={!yearKnown}
            onChange={toggleYear}
          />
          <Pressable accessible={false} hitSlop={12} onPress={toggleYear}>
            <Text size="mini" tone="muted">
              No year
            </Text>
          </Pressable>
        </View>
      </View>
      <Field
        accessibilityLabel="Phone"
        placeholder="Phone"
        keyboardType="phone-pad"
        autoComplete="off"
        maxLength={40}
        value={phone}
        onChangeText={setPhone}
      />
      <Field
        accessibilityLabel="Email"
        placeholder="Email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={254}
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setWrong(false);
        }}
      />
      {wrong && <Problem>Enter an email address, like name@mail.com.</Problem>}
      <Field
        multiline
        accessibilityLabel="Notes"
        placeholder="Notes"
        maxLength={5000}
        value={notes}
        onChangeText={setNotes}
      />
    </Editor>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  birthday: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
  },
  year: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
  },
});
