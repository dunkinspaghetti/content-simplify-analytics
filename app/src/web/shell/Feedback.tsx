// The feedback page (D-56). It sends what the person types, and nothing from their file, to
// feedback.php on the same site.

import { type FormEvent, useState } from "react";
import { track } from "../analytics-client.ts";
import { HOME_HREF } from "./route.ts";
import { Card, Label } from "./ui.tsx";

export const FEEDBACK_URL = "feedback.php";
const MAX = 2000;

type State = "idle" | "sending" | "sent" | "failed";

const FIELD = "w-full rounded-sm border border-edge bg-card px-3 py-2 text-ink";

export function Feedback() {
  const [state, setState] = useState<State>("idle");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setState("sending");
    try {
      const response = await fetch(FEEDBACK_URL, { method: "POST", body: new FormData(form) });
      if (!response.ok) throw new Error("not sent");
      track("feedback_sent");
      setState("sent");
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="shell flex max-w-[720px] flex-col gap-6">
      <div>
        <h1
          data-page-heading
          tabIndex={-1}
          className="font-title text-page-title font-semibold outline-none"
        >
          Tell us what you think
        </h1>
        <p className="mt-3 text-ink-2">
          What worked, what confused you, what is missing. Nothing from your file is sent with this.
        </p>
      </div>
      {state === "sent" ? (
        <Card title="Thank you">
          <p
            role="status"
            ref={(el) => el?.focus()}
            tabIndex={-1}
            className="text-ink-2 outline-none"
          >
            Your note was sent.{" "}
            <a className="text-secondary underline underline-offset-4" href={HOME_HREF}>
              Back to the tools
            </a>
          </p>
        </Card>
      ) : (
        <Card>
          <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
            <label className="flex flex-col gap-1.5">
              <Label as="span">Your note</Label>
              <textarea name="message" required maxLength={MAX} rows={6} className={FIELD} />
            </label>
            <label className="flex flex-col gap-1.5">
              <Label as="span">How easy was it? (optional)</Label>
              <select name="rating" defaultValue="" className={`${FIELD} h-10 max-w-[240px]`}>
                <option value="">No answer</option>
                <option value="1">1, very hard</option>
                <option value="2">2</option>
                <option value="3">3</option>
                <option value="4">4</option>
                <option value="5">5, very easy</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <Label as="span">Where can we reply? (optional)</Label>
              <input name="reply" type="email" maxLength={200} className={`${FIELD} h-10`} />
            </label>
            <div aria-hidden="true" className="absolute -left-[9999px]">
              <label>
                Leave this empty
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={state === "sending"}
                className="h-10 rounded-full bg-primary px-5 font-head transition-colors text-small font-semibold text-card hover:bg-primary-strong"
              >
                {state === "sending" ? "Sending..." : "Send"}
              </button>
              {state === "failed" && (
                <p role="alert" className="text-small text-act-fg">
                  The note could not be sent. Please try again later.
                </p>
              )}
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
