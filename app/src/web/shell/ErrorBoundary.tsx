// Catches a crash while a page draws, so the person sees a plain message and a way out instead of
// a blank screen. Start again forgets this visit's results (the crash may come from one) and goes
// to Home. The page frame around it stays.

import { Component, type ErrorInfo, type ReactNode } from "react";
import { clearVisit } from "../visit.ts";
import { HOME_HREF } from "./route.ts";
import { Button, Card } from "./ui.tsx";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    // Nothing leaves the page. The console keeps the detail for whoever is helping.
    console.error(error, info.componentStack);
  }

  startAgain = () => {
    clearVisit();
    window.location.hash = HOME_HREF;
    this.setState({ failed: false });
  };

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="shell flex max-w-[720px] flex-col gap-4">
        <h1
          data-page-heading
          tabIndex={-1}
          ref={(el) => el?.focus()}
          className="font-title text-page-title font-semibold outline-none"
        >
          Something went wrong on this page
        </h1>
        <Card>
          <p role="alert" className="text-ink-2">
            The page could not be drawn. Your file was not sent anywhere and nothing was saved.
            Press Start again to go back to the start, then run your file again. If it happens
            again, tell us on the feedback page.
          </p>
          <div className="mt-4">
            <Button onClick={this.startAgain}>Start again</Button>
          </div>
        </Card>
      </div>
    );
  }
}
