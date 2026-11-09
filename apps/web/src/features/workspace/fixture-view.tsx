import type { ComponentType, ReactElement } from "react";
import { useMockMode } from "@/mocks/mode";
import { PageState } from "@/components/page-state";
import { ViewHeader } from "@/components/view-layout";

export function Unavailable({ title }: { title: string }) {
  return (
    <section>
      <ViewHeader title={title} />
      <PageState
        kind="empty"
        title="Not available yet"
        description="Your workspace is ready. This feature will become available as the engineering workflow is connected."
      />
    </section>
  );
}
export function fixtureView(
  Component: ComponentType,
  title: string,
): () => ReactElement {
  return function FixtureView() {
    return useMockMode() ? <Component /> : <Unavailable title={title} />;
  };
}
