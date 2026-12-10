// The second file of the Loyalty and Growth tool: the survey answers. It is optional, so the page
// offers a file, the template, or a skip. Shown after the customer file has been checked, still
// inside step 3.

import { DataNeeds } from "./DataNeeds.tsx";
import { Nav, Title } from "./Shell.tsx";
import { ChooseFile } from "./StartScreen.tsx";
import { Button, Card } from "./shell/ui.tsx";

export function SurveyStep({
  customers,
  busy,
  onFile,
  onTemplate,
  onSkip,
  onCancel,
}: {
  // How many customer rows are waiting.
  customers: number;
  busy: boolean;
  onFile: (file: File | undefined) => void;
  onTemplate: () => void;
  onSkip: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <Title
        step={3}
        heading="Add your survey answers"
        lead={`Your customer file is ready (${customers} customer${customers === 1 ? "" : "s"}). If you asked customers how likely they are to recommend you, from 0 to 10, add the answers to see your loyalty score. This step is optional.`}
      />
      <div className="grid grid-cols-12 gap-6">
        <Card title="Your survey file" className="col-span-7">
          <div className="flex flex-col items-start gap-3">
            <ChooseFile busy={busy} onFile={onFile}>
              Use my survey file
            </ChooseFile>
            <p className="text-small text-ink-2">
              Put the same Customer ID in both files and each answer is matched to its customer.
              Without it, answers are matched by group only.
            </p>
          </div>
        </Card>
        <Card title="No survey file?" className="col-span-5">
          <div className="flex flex-col items-start gap-3">
            <Button kind="secondary" onClick={onTemplate}>
              Get the survey template file
            </Button>
          </div>
        </Card>
        <Card title="What the survey file needs" className="col-span-12">
          <DataNeeds engine="clv-survey" />
        </Card>
      </div>
      <Nav>
        <Button disabled={busy} onClick={onSkip}>
          Skip and see the dashboard
        </Button>
        <Button kind="text" disabled={busy} onClick={onCancel}>
          Back to the start
        </Button>
      </Nav>
    </>
  );
}
