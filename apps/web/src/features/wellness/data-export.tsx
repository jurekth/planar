import { Button } from "@newfront/ui/components/button";
import { useDataExport, type ExportFile } from "@newfront/data/data-export";
import { SettingsRow } from "@/features/workspace";

function download({ name, type, text }: ExportFile) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function ExportRow() {
  const { pending, failed, status, run } = useDataExport(
    download,
    "Download started.",
  );
  return (
    <SettingsRow
      label="Export"
      description={
        <span
          role={failed ? "alert" : "status"}
          className={failed ? "tracker-error" : undefined}
        >
          {status}
        </span>
      }
    >
      {(["csv", "json"] as const).map((format) => (
        <Button
          key={format}
          size="sm"
          variant="secondary"
          disabled={pending}
          onClick={() => void run(format)}
        >
          {format.toUpperCase()}
        </Button>
      ))}
    </SettingsRow>
  );
}
