// The privacy page. It says only what the app does today. Wave 04.2 moved the calculation into the
// browser. Wave 04.3 added visitor counts (Umami, and GA4 after consent) and the feedback form, and
// this text changed in the same pull request.

import { HOME_HREF } from "./route.ts";
import { Card } from "./ui.tsx";

export function Privacy() {
  return (
    <div className="shell flex max-w-[720px] flex-col gap-6">
      <div>
        <h1
          data-page-heading
          tabIndex={-1}
          className="font-title text-page-title font-semibold outline-none"
        >
          How your data is handled
        </h1>
        <p className="mt-3 text-ink-2">
          Short and plain. If something here stops being true, this page changes first.
        </p>
      </div>

      <Card title="Your file">
        <ul className="flex flex-col gap-3 text-ink-2">
          <li>
            Your file is opened and worked out inside your browser tab. The rows are not sent to
            this site or to anyone else.
          </li>
          <li>Nothing is saved on this site or in your browser. Close the tab and it is gone.</li>
          <li>
            The Business health page shows the results of the tools you ran in this visit. They are
            held in the memory of this tab only, never written to your browser, and a reload or
            closing the tab empties them.
          </li>
        </ul>
      </Card>

      <Card title="What we do not do">
        <ul className="flex flex-col gap-3 text-ink-2">
          <li>There are no accounts, and no sign in.</li>
          <li>There are no advertising scripts and nothing is sold or shared.</li>
          <li>Fonts come from this site, not from another company.</li>
          <li>
            Your file, its column names and its numbers are never part of a visitor count, a
            download or a feedback note.
          </li>
        </ul>
      </Card>

      <Card title="Visitor counts">
        <ul className="flex flex-col gap-3 text-ink-2">
          <li>
            We count visits with Umami, which sets no cookie and keeps no personal profile. It sees
            which page was opened (for example the Customer Retention Engine) and which buttons were
            used (for example a download). Like any website visit, it also sees your browser, screen
            size, language and a rough location.
          </li>
          <li>
            Google Analytics only loads if you press Accept on the banner. It is set not to use
            advertising features. If you press No thanks, nothing is loaded from Google. We do not
            remember your answer, so the banner asks again on your next visit.
          </li>
        </ul>
      </Card>

      <Card title="Ask an AI">
        <p className="text-ink-2">
          The Ask an AI box writes a question for you to copy. It holds totals and shares only, and
          for the marketing check it also holds the channel names you used. The page does not send
          it anywhere. What you paste into an AI chat is then handled by that service.
        </p>
      </Card>

      <Card title="Pro waitlist">
        <p className="text-ink-2">
          The Join the waitlist button under a dashboard opens our Substack page in a new tab. We
          count that the button was pressed, like the other buttons. Nothing from your file goes
          with it. If you subscribe there, Substack handles your email address under its own privacy
          policy.
        </p>
      </Card>

      <Card title="Feedback">
        <p className="text-ink-2">
          If you send a note on the feedback page, we receive the note, the rating and the reply
          address if you gave one. Nothing else is attached.
        </p>
      </Card>

      <p>
        <a className="text-secondary underline underline-offset-4" href={HOME_HREF}>
          Back to the tools
        </a>
      </p>
    </div>
  );
}
