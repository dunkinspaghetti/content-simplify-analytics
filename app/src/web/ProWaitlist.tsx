// The "Pro is coming" card under every dashboard (tracker task 0.2). Its text lives in pro.ts.

import { track } from "./analytics-client.ts";
import { PRO_TEASER, PRO_WAITLIST_ON, PRO_WAITLIST_URL } from "./pro.ts";
import { Card, LinkButton } from "./shell/ui.tsx";

export function ProWaitlist() {
  if (!PRO_WAITLIST_ON) return null;
  return (
    <div className="mt-8 print:hidden" data-pro-waitlist>
      <Card title={PRO_TEASER.title}>
        <p className="text-ink-2">{PRO_TEASER.lead}</p>
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-small text-ink-2">
          {PRO_TEASER.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <LinkButton href={PRO_WAITLIST_URL} newTab onClick={() => track("pro_waitlist_click")}>
            {PRO_TEASER.button}
          </LinkButton>
          <span className="text-small text-muted">{PRO_TEASER.note}</span>
        </div>
      </Card>
    </div>
  );
}
