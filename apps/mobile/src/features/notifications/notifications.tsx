import {
  describe,
  reminders,
  useNotifications as useFeed,
} from "@newfront/data/notifications";
import { place, type Notification } from "@newfront/domain";
import { useEffect, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button, Failure, Loading, Problem } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import type { About, Destination } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import {
  planReminders,
  useReminderPermission,
  useTappedReminder,
} from "./reminders";

type Open = (to: Destination, about: About) => void;

/**
 * What deserves attention now. It also plans the phone's own reminders and
 * follows a pressed one, so it has to stay in use while someone is signed in.
 */
export function useNotifications(open: Open) {
  const permission = useReminderPermission();
  const { granted } = permission;
  const { now, items, unread, mark, noticed, read, ...feed } = useFeed(
    ({ at }) => permission.shown(at),
  );

  const today = place(now).day;
  const planned = useMemo(
    () => noticed && read && reminders(noticed, read, now),
    // Those of today were planned before, so only a new day adds more.
    [noticed, read, today],
  );
  useEffect(() => {
    if (planned && granted)
      planReminders(
        planned,
        unread.map(({ key }) => key),
      );
  }, [planned, granted]);

  const { tapped, forget } = useTappedReminder();
  useEffect(() => {
    if (!tapped) return;
    const { to, ...about } = tapped.target;
    open(to, about);
  }, [tapped]);
  const loaded = !!items;
  useEffect(() => {
    if (!tapped || !loaded) return;
    mark(unread.filter(({ key }) => key === tapped.key));
    forget();
  }, [tapped, loaded]);

  return {
    now,
    items,
    unread,
    mark,
    permission,
    ...feed,
    show(item: Notification) {
      if (unread.includes(item)) mark([item]);
      const { to, ...about } = describe(item, now).target;
      open(to, about);
    },
  };
}

export function NotificationList({
  now,
  items,
  unread,
  mark,
  permission,
  error,
  unsaved,
  retry,
  show,
}: ReturnType<typeof useNotifications>) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text
          accessibilityRole="header"
          size="mini"
          weight="medium"
          tone="muted"
        >
          Notifications
        </Text>
        {unread.length > 0 && (
          <Button
            size="small"
            variant="plain"
            label="Mark all read"
            onPress={() => mark(unread)}
          />
        )}
      </View>
      {unsaved && <Problem>Couldn’t mark as read. Try again.</Problem>}
      {items?.length ? (
        <View style={styles.list}>
          {items.map((item) => (
            <NotificationRow
              key={item.key}
              {...describe(item, now)}
              isNew={unread.includes(item)}
              onPress={() => show(item)}
            />
          ))}
        </View>
      ) : items ? (
        <Text tone="muted" style={styles.nothing}>
          Nothing right now
        </Text>
      ) : error ? (
        <Failure title="Couldn’t load notifications" onRetry={retry} />
      ) : (
        <Loading label="Loading notifications" />
      )}
      {permission.off && (
        <View style={[styles.offer, { backgroundColor: theme.card }]}>
          <Text style={styles.fill}>Get reminders when Planar is closed</Text>
          <Button
            size="small"
            label="Turn on"
            onPress={() => void permission.turnOn()}
          />
        </View>
      )}
    </View>
  );
}

function NotificationRow({
  icon,
  title,
  detail,
  isNew,
  onPress,
}: Omit<ReturnType<typeof describe>, "target"> & {
  isNew: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = isNew ? theme.foreground : theme.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, ...(isNew ? ["New"] : [])].join(", ")}
      onPress={onPress}
      android_ripple={{ color: theme.pressed, foreground: true }}
      style={styles.row}
    >
      <Icon of={icon} size={20} color={color} />
      <View style={styles.fill}>
        <Text weight="medium" color={color}>
          {title}
        </Text>
        <Text size="mini" tone="muted">
          {detail}
        </Text>
      </View>
      {isNew && (
        <View style={[styles.dot, { backgroundColor: theme.primary }]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  section: { gap: 4 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 34,
    marginRight: -12,
  },
  list: { marginHorizontal: -20 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 56,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  nothing: { paddingBottom: 8 },
  offer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
  },
});
