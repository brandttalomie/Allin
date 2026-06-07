import { PageIntro } from "../../components/PageIntro";
import { ChecklistCustomizationWizard } from "./ChecklistCustomizationWizard";

export function CustomizationPage() {
  return (
    <section className="page page-grid">
      <PageIntro
        kicker="Claims Setup"
        title="Workflow Phrasing And Checklist Design"
        description="This page is the design side of the Claims workspace. Use it to tune checkpoint language and checklist structure, then return to Claims to see those changes in action."
      />
      <ChecklistCustomizationWizard />
    </section>
  );
}
