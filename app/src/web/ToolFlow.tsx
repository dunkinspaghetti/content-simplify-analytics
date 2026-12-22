import { useEffect, useRef, useState } from "react";
import type { RaceTargets } from "../engines/race/types.ts";
import type { RfmThresholds } from "../engines/rfm/constants.ts";
import { track } from "./analytics-client.ts";
import type { EngineChoice } from "./columns.ts";
import { AarrrDashboard } from "./dashboard/AarrrDashboard.tsx";
import { AidaDashboard } from "./dashboard/AidaDashboard.tsx";
import { ClvNpsDashboard } from "./dashboard/ClvNpsDashboard.tsx";
import { RaceDashboard } from "./dashboard/RaceDashboard.tsx";
import { RfmDashboard } from "./dashboard/RfmDashboard.tsx";
import { sampleRequest } from "./examples.ts";
import { readTables, saveBlob, saveTextFile } from "./file-input.ts";
import { todayIso } from "./format.ts";
import { ImportStep, type RunExtra } from "./ImportStep.tsx";
import { ManualForm } from "./ManualForm.tsx";
import { exampleOrdersTable } from "./orders-mode.ts";
import { ProWaitlist } from "./ProWaitlist.tsx";
import { type RunOutcome, type RunRequest, runTable } from "./run-table.ts";
import { ErrorPanel, LoadingPanel, Nav, Rail, type Step } from "./Shell.tsx";
import { StartScreen } from "./StartScreen.tsx";
import { SurveyStep } from "./SurveyStep.tsx";
import type { View } from "./shell/settings.tsx";
import { Button, LinkButton, Notice } from "./shell/ui.tsx";
import { aidaFormQuestions, templateCsv, templateFileName } from "./template.ts";
import { atCurrency, getVisit, setVisit } from "./visit.ts";
import type { SheetTable } from "./xlsx.ts";

export interface ToolFlowProps {
  engine: EngineChoice;
  // The money label from the header.
  currency: string;
  view: View;
  // Tells the shell whether results are on screen, so the header shows the view switch then.
  onResultsShown: (shown: boolean) => void;
}

export function ToolFlow({ engine: toolEngine, currency, view, onResultsShown }: ToolFlowProps) {
  // A tool opened again in the same visit shows its last result (visit.ts, memory only).
  const [saved] = useState(() => {
    const entry = getVisit(toolEngine);
    return entry ? atCurrency(entry, currency) : undefined;
  });
  const [step, setStep] = useState<Step>(saved ? 4 : 1);
  const [typing, setTyping] = useState(false);
  const [outcome, setOutcome] = useState<RunOutcome | null>(saved?.outcome ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A chosen file waits here while the user checks its header row and columns.
  const [pending, setPending] = useState<{
    engine: EngineChoice;
    name: string;
    sheets: SheetTable[];
    example?: boolean;
  } | null>(null);
  // Step 1 shows the orders shortcut (RFM and CLV-NPS): a list of orders instead of a customer list.
  const [ordersMode, setOrdersMode] = useState(false);
  // CLV-NPS from orders: the report date and notes wait with the customers for the survey step.
  const [extra, setExtra] = useState<RunExtra>({});
  // The last request, so changing the currency can run the same rows again.
  const [lastRequest, setLastRequest] = useState<RunRequest | null>(saved?.request ?? null);
  // RFM cut points typed on the dashboard. A new file or Start again clears them; a change of the
  // money label keeps them.
  const [typed, setTyped] = useState<RfmThresholds | null>(saved?.typed?.thresholds ?? null);
  // RACE targets typed on the dashboard, kept and cleared the same way.
  const [typedTargets, setTypedTargets] = useState<RaceTargets | null>(
    saved?.typed?.targets ?? null,
  );
  // CLV-NPS: the matched customer file waits here while the person adds the survey file, or skips it.
  const [customers, setCustomers] = useState<string[][] | null>(null);
  // CLV-NPS: the share of money at risk that could be won back, typed on the dashboard.
  const [typedRecovery, setTypedRecovery] = useState<number | null>(
    saved?.typed?.recoveryRate ?? null,
  );

  // Move the keyboard to the heading of the new step, so a screen reader or keyboard user starts
  // at the top of what changed. Skipped on the first render.
  const firstRender = useRef(true);
  const hasResults = outcome !== null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the step or results change
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    document.querySelector<HTMLElement>("[data-step-heading]")?.focus({ preventScroll: false });
  }, [step, hasResults]);

  function execute(request: RunRequest) {
    track("tool_started");
    setStep(4);
    setBusy(true);
    setError(null);
    setOutcome(null);
    try {
      setOutcome(runTable(request));
      setLastRequest(request);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setStep(1);
    setTyping(false);
    setOrdersMode(false);
    setExtra({});
    setOutcome(null);
    setError(null);
    setPending(null);
    setLastRequest(null);
    setTyped(null);
    setTypedTargets(null);
    setCustomers(null);
    setTypedRecovery(null);
  }

  async function onFile(chosen: EngineChoice, file: File | undefined) {
    if (!file) return;
    // The survey file belongs to the customer file already waiting, so it keeps it.
    if (chosen === "clv-survey") {
      setError(null);
      setPending(null);
    } else reset();
    setBusy(true);
    try {
      const sheets = await readTables(file);
      setPending({ engine: chosen, name: file.name, sheets });
      setStep(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The file could not be read.");
    } finally {
      setBusy(false);
    }
  }

  // Made-up orders go through the same matching steps as a chosen file.
  function onOrdersExample() {
    reset();
    setPending({
      engine: "orders",
      name: "example-orders.csv",
      sheets: [{ name: "Example orders", table: exampleOrdersTable(todayIso()) }],
      example: true,
    });
    setStep(2);
  }

  function onExample(chosen: EngineChoice) {
    reset();
    execute({
      engine: chosen,
      ...sampleRequest(chosen),
      currency,
      example: true,
    });
  }

  // The header's money label changed: work out the same rows again with the new label.
  const shownCurrency = useRef(currency);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only when the label changes
  useEffect(() => {
    if (shownCurrency.current === currency) return;
    shownCurrency.current = currency;
    if (lastRequest && outcome) {
      const at = step;
      execute({ ...lastRequest, currency });
      // The same rows worked out again: stay on the step the person is reading.
      setStep(at);
    }
  }, [currency]);

  // The visit store mirrors what is on screen, typed values included: a new run replaces it, Start
  // again clears it.
  useEffect(
    () =>
      setVisit(
        toolEngine,
        outcome
          ? {
              outcome,
              request: lastRequest,
              typed: {
                ...(typed && { thresholds: typed }),
                ...(typedTargets && { targets: typedTargets }),
                ...(typedRecovery !== null && { recoveryRate: typedRecovery }),
              },
            }
          : null,
      ),
    [outcome, lastRequest, toolEngine, typed, typedTargets, typedRecovery],
  );

  useEffect(() => {
    onResultsShown(outcome !== null);
    return () => onResultsShown(false);
  }, [outcome, onResultsShown]);

  const banner = lastRequest?.example ? (
    <div role="status" className="print:hidden">
      <Notice kind="info" title="Example data">
        <span className="flex flex-wrap items-center gap-4">
          You are looking at example data. It is not your business.
          <Button kind="secondary" onClick={reset}>
            Use my own data
          </Button>
        </span>
      </Notice>
    </div>
  ) : null;
  const part = step === 5 ? "next" : "dashboard";
  const results = step >= 4 && outcome !== null;
  const matching = step === 2 || step === 3;

  const drawDashboard = (o: RunOutcome, p: "dashboard" | "next") => {
    switch (o.engine) {
      case "rfm":
        return (
          <RfmDashboard
            result={o.result}
            request={lastRequest}
            typed={typed}
            onTyped={setTyped}
            view={view}
            part={p}
            banner={banner}
          />
        );
      case "race":
        return (
          <RaceDashboard
            result={o.result}
            request={lastRequest}
            typed={typedTargets}
            onTyped={setTypedTargets}
            view={view}
            part={p}
            banner={banner}
          />
        );
      case "clv-nps":
        return (
          <ClvNpsDashboard
            result={o.result}
            request={lastRequest}
            typed={typedRecovery}
            onTyped={setTypedRecovery}
            view={view}
            part={p}
            banner={banner}
          />
        );
      case "aida":
        return <AidaDashboard result={o.result} view={view} part={p} banner={banner} />;
      case "aarrr-rarra":
        return <AarrrDashboard result={o.result} view={view} part={p} banner={banner} />;
    }
  };

  return (
    <div className="shell flex gap-8">
      <Rail step={step} results={outcome !== null} onGo={setStep} />
      <div className="min-w-0 flex-1">
        {step === 1 && (
          <>
            <StartScreen
              busy={busy}
              engine={toolEngine}
              onFile={(file) => void onFile(ordersMode ? "orders" : toolEngine, file)}
              orders={ordersMode}
              onOrders={setOrdersMode}
              onOrdersExample={onOrdersExample}
              onExample={() => onExample(toolEngine)}
              onTemplate={(chosen) => saveTextFile(templateFileName(chosen), templateCsv(chosen))}
              onFormList={() =>
                saveBlob(
                  "afs-aida-google-form-questions.txt",
                  new Blob([aidaFormQuestions()], { type: "text/plain;charset=utf-8" }),
                )
              }
              onTypeRows={() => {
                reset();
                setTyping(true);
                setStep(2);
              }}
            />
            {busy && <LoadingPanel>Reading your file...</LoadingPanel>}
            {error && <ErrorPanel message={error} onBack={reset} />}
          </>
        )}

        {step === 2 && typing && (
          <ManualForm
            disabled={busy}
            onBack={reset}
            onRun={(table, rowMap) => {
              setPending(null);
              execute({ engine: "race", table, currency, rowMap });
            }}
          />
        )}

        {matching && pending && (
          <ImportStep
            key={`${pending.name}-${pending.engine}`}
            engine={pending.engine}
            fileName={pending.name}
            sheets={pending.sheets}
            currency={currency}
            target={toolEngine === "clv-nps" ? "clv-nps" : "rfm"}
            busy={busy}
            step={step}
            onStep={setStep}
            runLabel={
              pending.engine === "clv-nps" ||
              (pending.engine === "orders" && toolEngine === "clv-nps")
                ? "Add survey answers"
                : "See the dashboard"
            }
            customers={pending.engine === "clv-survey" ? (customers ?? undefined) : undefined}
            onCancel={
              pending.engine === "clv-survey"
                ? () => {
                    setPending(null);
                    setStep(3);
                  }
                : pending.engine === "orders"
                  ? () => {
                      reset();
                      setOrdersMode(true);
                    }
                  : reset
            }
            onRun={(table, more) => {
              const { engine: chosen, example } = pending;
              setPending(null);
              // Orders were added up per customer: the table is now the tool's own customer file.
              const as = chosen === "orders" ? toolEngine : chosen;
              const asOf = more.asOfDate ? { asOfDate: more.asOfDate } : {};
              const notes = more.notes?.length ? { notes: more.notes } : {};
              const flag = example ? { example: true } : {};
              if (as === "clv-nps") {
                setCustomers(table);
                setExtra({ ...asOf, ...notes, ...flag });
                setStep(3);
              } else if (as === "clv-survey" && customers)
                execute({
                  engine: "clv-nps",
                  table: customers,
                  responses: table,
                  currency,
                  ...extra,
                });
              else execute({ engine: as, table, currency, ...asOf, ...notes, ...flag });
            }}
          />
        )}

        {step === 3 && customers && !pending && (
          <>
            <SurveyStep
              customers={customers.length - 1}
              busy={busy}
              onFile={(file) => void onFile("clv-survey", file)}
              onTemplate={() =>
                saveTextFile(templateFileName("clv-survey"), templateCsv("clv-survey"))
              }
              onSkip={() => execute({ engine: "clv-nps", table: customers, currency, ...extra })}
              onCancel={reset}
            />
            {error && <ErrorPanel message={error} onBack={() => setError(null)} />}
          </>
        )}

        {step >= 4 && busy && <LoadingPanel>Working out your results...</LoadingPanel>}
        {step >= 4 && error && <ErrorPanel message={error} onBack={reset} />}

        {results && outcome && (
          <>
            {drawDashboard(outcome, part)}
            <Nav>
              {step === 4 ? (
                <>
                  <Button onClick={() => setStep(5)}>See what to do next</Button>
                  <Button kind="secondary" disabled={busy} onClick={reset}>
                    Start again
                  </Button>
                </>
              ) : (
                <>
                  <LinkButton href="#/">Pick another tool</LinkButton>
                  <Button kind="text" onClick={() => setStep(4)}>
                    Back to the dashboard
                  </Button>
                </>
              )}
            </Nav>
            <ProWaitlist />
            {step === 5 && (
              // The charts of step 4, kept out of sight so Save the charts as a picture still finds them, and
              // printed after the plan so the PDF from step 5 holds the dashboard too.
              <div
                inert
                aria-hidden="true"
                className="absolute -left-[10000px] top-0 w-[1100px] print:static print:w-auto"
              >
                {drawDashboard(outcome, "dashboard")}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
