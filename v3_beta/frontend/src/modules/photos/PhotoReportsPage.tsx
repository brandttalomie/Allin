import { Breadcrumbs } from "../../components/Breadcrumbs";
import { PageIntro } from "../../components/PageIntro";
import { useDeviceType } from "../../lib/useDeviceType";
import { getClaimPhotoEntries } from "../../services/claimPhotos";
import { PhotoWorkspaceScaffold } from "./PhotoWorkspaceScaffold";

export function PhotoReportsPage() {
  const deviceType = useDeviceType();
  const claimId =
    new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("claimId")
    || (typeof window === "undefined" ? "" : window.localStorage.getItem("claims-os-photo-claim-id"))
    || "";
  const entries = getClaimPhotoEntries(claimId);
  const workspace = (
    <PhotoWorkspaceScaffold
      title="Photos Workspace Ready"
      subtitle="Standalone photo route"
      description="This route is now prepared as the main Figma handoff surface for photo tools, gallery layouts, and image review interactions."
      deviceType={deviceType}
      entries={entries}
      claim={claimId ? { id: claimId } : null}
      scopeLabel="Photos"
    />
  );

  if (deviceType === "phone") {
    return (
      <section className="page page-grid photo-reset-page">
        {workspace}
      </section>
    );
  }

  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Photos"
        title="Photos Reset In Progress"
        description="The current Photos tab tools were removed so this module can be rebuilt from a clean slate."
      />
      <Breadcrumbs
        items={[
          { label: "Dashboard" },
          { label: "Photos", current: true },
        ]}
      />
      {workspace}
    </section>
  );
}
