import type { DayRecord, RecordContent } from "@newfront/domain";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";

/** Every meal or clinical result, latest day first. */
export function useRecords() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(orpc.records.list.queryOptions({ input: { workspaceId } }));
}

type RecordOf<K extends RecordContent["kind"]> = DayRecord<
  Extract<RecordContent, { kind: K }>
>;
/** One kind of record, latest day first. */
export function useRecordsOf<K extends RecordContent["kind"]>(kind: K) {
  const { data, isError, error, refetch } = useRecords();
  const records = data?.filter(
    (record): record is RecordOf<K> => record.content.kind === kind,
  );
  return {
    data: records,
    isError,
    error,
    refetch,
  };
}
export type { RecordOf };

/** Later IDs sort after earlier ones, which keeps a day's records in the order they were added. */
export function recordId(at = Date.now()) {
  const time = at.toString(16).padStart(12, "0");
  const random = crypto.randomUUID();
  return `${time.slice(0, 8)}-${time.slice(8)}-7${random.slice(15)}`;
}

/** Writes records and shows the result without loading them all again. */
export function useSaveRecord() {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const input = { workspaceId };
  const save = useMutation(
    orpc.records.save.mutationOptions({
      networkMode: "always",
      onSuccess: (_, { changes }) =>
        cache.setQueryData(
          orpc.records.list.queryKey({ input }),
          (records) =>
            records &&
            [
              ...changes.flatMap(({ id, version, next }) =>
                next ? [{ id, version, source: null, ...next }] : [],
              ),
              ...records.filter(({ id }) => !changes.some((c) => c.id === id)),
            ].toSorted((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)),
        ),
      onError: () =>
        cache.invalidateQueries({ queryKey: orpc.records.list.key() }),
    }),
  );
  return {
    /** Replaces a record, adds one when there is none yet, or deletes it for a null `next`. */
    write: (
      id: string,
      previous: DayRecord | null,
      next: { day: string; content: RecordContent } | null,
    ) =>
      save.mutateAsync({
        workspaceId,
        changes: [
          {
            id,
            previous: previous?.version ?? null,
            version: crypto.randomUUID(),
            next,
          },
        ],
      }),
    /** Adds several to one day in this order, or none if that fails. */
    add: (day: string, contents: RecordContent[]) => {
      const now = Date.now();
      return save.mutateAsync({
        workspaceId,
        changes: contents.map((content, i) => ({
          id: recordId(now + i),
          previous: null,
          version: crypto.randomUUID(),
          next: { day, content },
        })),
      });
    },
    pending: save.isPending,
    error: !save.isError
      ? null
      : "code" in save.error && save.error.code === "CONFLICT"
        ? save.error.message
        : "Couldn’t save. Check the values and your connection.",
    reset: save.reset,
  };
}

/** Opens, saves and deletes one record at a time. */
export function useRecordEditor<C extends RecordContent>() {
  const save = useSaveRecord();
  const { error, pending } = save;
  const [editing, setEditing] = useState<{
    record: DayRecord<C> | null;
    id: string;
  }>();
  const [deleting, setDeleting] = useState<DayRecord<C>>();
  const write = (...change: Parameters<typeof save.write>) =>
    void save.write(...change).then(
      () => {
        setEditing(undefined);
        setDeleting(undefined);
      },
      // The open dialog shows the error.
      () => undefined,
    );
  return {
    open(record: DayRecord<C> | null) {
      save.reset();
      setEditing({ record, id: record?.id ?? recordId() });
    },
    editing: editing && {
      record: editing.record,
      props: {
        pending,
        error,
        onClose: () => setEditing(undefined),
        remove: editing.record
          ? {
              label: "Delete",
              run: () => {
                save.reset();
                setDeleting(editing.record!);
                setEditing(undefined);
              },
            }
          : undefined,
      },
      save: (day: string, content: C) =>
        write(editing.id, editing.record, { day, content }),
    },
    /** What the dialog that asks before deleting needs. */
    deleting: deleting && {
      title: `Delete ${deleting.content.name}?`,
      description: "This can’t be undone.",
      confirmLabel: "Delete",
      pending,
      error,
      onClose: () => setDeleting(undefined),
      onConfirm: () => write(deleting.id, deleting, null),
    },
  };
}
