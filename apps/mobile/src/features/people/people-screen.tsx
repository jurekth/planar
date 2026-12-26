import type { Person } from "@newfront/domain";
import {
  birthdayLabel,
  emailLink,
  initials,
  matchesPerson,
  phoneLink,
  usePeople,
  useSavePerson,
} from "@newfront/data/people";
import { recordId } from "@newfront/data/records";
import {
  ChatIcon,
  PeopleIcon,
  PhoneIcon,
  PlusIcon,
} from "@newfront/ui/components/icons";
import { useState } from "react";
import { FlatList, Linking, Pressable, StyleSheet, View } from "react-native";
import { Button, Field, IconButton } from "../../components/controls";
import {
  Empty,
  Loaded,
  PageHead,
  Refresh,
  Screen,
  gutter,
} from "../../components/screen";
import { Confirm } from "../../components/sheet";
import { Text } from "../../components/text";
import { toast } from "../../components/toast";
import { useNavigation } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import { PeopleArt } from "./people-art";
import { PersonEditor } from "./person-editor";

export function PeopleScreen() {
  const { place } = useNavigation();
  return (
    <Loaded label="people" query={usePeople()}>
      {/* Opens again for each person it is opened for. */}
      {(people) => (
        <People key={place.item} people={people} linked={place.item} />
      )}
    </Loaded>
  );
}

function People({ people, linked }: { people: Person[]; linked?: string }) {
  const { replace } = useNavigation();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{
    id: string;
    person: Person | null;
  } | null>(() => {
    const person = people.find(({ id }) => id === linked);
    return person ? { id: person.id, person } : null;
  });
  const [deleting, setDeleting] = useState<Person | null>(null);
  function close() {
    setEditing(null);
    setDeleting(null);
    if (linked) replace({});
  }
  const save = useSavePerson(close);
  function open(person: Person | null) {
    save.reset();
    setEditing({ id: person?.id ?? recordId(), person });
  }
  const query = search.trim();
  return (
    <>
      {people.length ? (
        <FlatList
          data={people.filter((person) => matchesPerson(person, query))}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (
            <PersonRow person={item} onOpen={() => open(item)} />
          )}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={<Refresh />}
          // An element, so that typing keeps the search field.
          ListHeaderComponent={
            <View style={styles.head}>
              <PageHead
                title={`${people.length} ${people.length === 1 ? "person" : "people"}`}
              >
                <Button
                  size="small"
                  icon={PlusIcon}
                  label="Add person"
                  onPress={() => open(null)}
                />
              </PageHead>
              <Field
                accessibilityLabel="Search people"
                placeholder="Search people"
                autoCorrect={false}
                returnKeyType="search"
                value={search}
                onChangeText={setSearch}
              />
            </View>
          }
          ListEmptyComponent={<Empty icon={PeopleIcon} title="No matches" />}
        />
      ) : (
        <Screen>
          <View style={styles.none}>
            <PeopleArt />
            <View>
              <Empty
                title="No people yet"
                hint="Add someone’s birthday to get a reminder a week before."
                action={{ label: "Add person", onPress: () => open(null) }}
              />
            </View>
          </View>
        </Screen>
      )}
      {editing && (
        <PersonEditor
          key={editing.id}
          content={editing.person?.content ?? null}
          pending={save.pending}
          error={save.error}
          onClose={close}
          remove={
            editing.person
              ? {
                  label: "Delete",
                  run: () => {
                    save.reset();
                    setDeleting(editing.person);
                    setEditing(null);
                  },
                }
              : undefined
          }
          onSave={(content) => save.write(editing.id, editing.person, content)}
        />
      )}
      {deleting && (
        <Confirm
          danger
          title={`Delete ${deleting.content.name}?`}
          description="This can’t be undone."
          confirmLabel="Delete"
          pending={save.pending}
          error={save.error}
          onClose={close}
          onConfirm={() => save.write(deleting.id, deleting, null)}
        />
      )}
    </>
  );
}

const follow = (link: string) =>
  void Linking.openURL(link).catch(() =>
    toast("No app on this phone can open this."),
  );

function PersonRow({
  person: { content },
  onOpen,
}: {
  person: Person;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const { name, birthday, phone, email } = content;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[name, birthday && birthdayLabel(birthday)]
          .filter(Boolean)
          .join(", ")}
        onPress={onOpen}
        android_ripple={{ color: theme.control, foreground: true }}
        style={styles.person}
      >
        <View style={[styles.avatar, { backgroundColor: theme.control }]}>
          <Text weight="medium" maxFontSizeMultiplier={1.15}>
            {initials(name)}
          </Text>
        </View>
        <View style={styles.fill}>
          <Text size="body" weight="medium" numberOfLines={1}>
            {name}
          </Text>
          {birthday && (
            <Text size="mini" tone="muted">
              {birthdayLabel(birthday)}
            </Text>
          )}
        </View>
      </Pressable>
      {!!phone && (
        <IconButton
          filled
          icon={PhoneIcon}
          size={17}
          label={`Call ${name}`}
          onPress={() => follow(phoneLink(phone))}
        />
      )}
      {!!email && (
        <IconButton
          filled
          icon={ChatIcon}
          size={17}
          label={`Write to ${name}`}
          onPress={() => follow(emailLink(email))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingTop: 8, paddingBottom: 32 },
  head: { gap: 8, paddingHorizontal: gutter, paddingBottom: 8 },
  none: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingRight: gutter,
  },
  person: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingVertical: 6,
    paddingLeft: gutter,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
