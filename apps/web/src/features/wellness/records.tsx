import type { ReactNode } from "react";
import type { RecordContent } from "@newfront/domain";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import {
  type RecordOf,
  type useRecordEditor,
  useRecordsOf,
} from "@newfront/data/records";
import { ViewHeader } from "@/components/view-layout";
import { QueryFailure } from "@/components/page-state";
import { ScreenLoading, WellnessPage } from "./shared";

/** Loads one kind of record, and shows `empty` in place of the screen when there are none. */
export function RecordScreen<K extends RecordContent["kind"]>({
  title,
  empty,
  kind,
  dialog,
  children,
}: {
  title: string;
  /** Left out by a screen that is useful without records. */
  empty?: ReactNode;
  kind: K;
  /** Works on the records too, and stays open while the first one is added. */
  dialog?: (records: RecordOf<K>[]) => ReactNode;
  children: (records: RecordOf<K>[]) => ReactNode;
}) {
  const query = useRecordsOf(kind);
  const records = query.data;
  const screen =
    records && (records.length || !empty) ? (
      <WellnessPage title={title}>{children(records)}</WellnessPage>
    ) : (
      <section aria-label={title}>
        <ViewHeader title={title} />
        {records ? (
          empty
        ) : query.error ? (
          <QueryFailure
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <ScreenLoading title={title} />
        )}
      </section>
    );
  return (
    <>
      {screen}
      {records && dialog?.(records)}
    </>
  );
}

/** Asks before a record is deleted. */
export function DeleteRecord({
  error,
  ...dialog
}: NonNullable<ReturnType<typeof useRecordEditor>["deleting"]>) {
  return (
    <ConfirmDialog {...dialog}>
      {error && (
        <p role="alert" className="tracker-error">
          {error}
        </p>
      )}
    </ConfirmDialog>
  );
}
