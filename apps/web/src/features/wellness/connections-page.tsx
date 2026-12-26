import type { ReactNode } from "react";
import { Button } from "@newfront/ui/components/button";
import { ActivityIcon, HeartIcon } from "@newfront/ui/components/icons";
import { useHealth } from "@newfront/data/health";
import { useSources } from "@newfront/data/health-source";
import { SettingsGroup, SettingsPage, SettingsRow } from "@/features/workspace";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { GoogleHealthButton } from "./health-setup";
import { useGoogleHealth } from "./health-source";
import { ExportRow } from "./data-export";

function SourceRow({
  source,
  icon,
  pending,
  children,
}: {
  source: {
    label: string;
    failure?: string;
    status?: string;
    description: string;
    connected: boolean;
    disconnecting: boolean;
    disconnect: () => void;
  };
  icon: ReactNode;
  pending: boolean;
  children: ReactNode;
}) {
  return (
    <SettingsRow
      start={<span className="source-icon">{icon}</span>}
      label={source.label}
      description={
        source.failure ? (
          <span role="alert" className="tracker-error">
            {source.failure}
          </span>
        ) : source.status ? (
          <span role="status">{source.status}</span>
        ) : (
          source.description
        )
      }
    >
      {source.connected && (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={source.disconnect}
        >
          {source.disconnecting ? "Disconnecting…" : "Disconnect"}
        </Button>
      )}
      {children}
    </SettingsRow>
  );
}

export function ConnectionsPage() {
  const query = useHealth();
  const access = useGoogleHealth();
  const { google, demo, pending } = useSources(access);
  if (!query.data)
    return (
      <SettingsPage title="Connections">
        {query.isError ? (
          <QueryFailure
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <PageLoading label="Loading connections" />
        )}
      </SettingsPage>
    );
  return (
    <SettingsPage title="Connections">
      <SettingsGroup title="Health sources">
        {google && (
          <SourceRow
            source={google}
            icon={<ActivityIcon size={18} />}
            pending={pending}
          >
            <GoogleHealthButton
              google={access}
              label="Connect"
              size="sm"
              variant="secondary"
              disabled={pending}
            />
          </SourceRow>
        )}
        {demo && (
          <SourceRow
            source={demo}
            icon={<HeartIcon size={18} />}
            pending={pending}
          >
            <Button
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={demo.action.run}
            >
              {demo.action.label}
            </Button>
          </SourceRow>
        )}
      </SettingsGroup>
      <SettingsGroup title="Your data">
        <ExportRow />
      </SettingsGroup>
    </SettingsPage>
  );
}
