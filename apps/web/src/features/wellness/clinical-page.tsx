import { useState } from "react";
import {
  clinicalGroups,
  roundAmount,
  type ClinicalContent,
  type ClinicalGroup,
  type TestDefinition,
} from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import {
  CheckIcon,
  PlusIcon,
  WarningIcon,
} from "@newfront/ui/components/icons";
import { Input } from "@newfront/ui/components/input";
import { EmptyState } from "@newfront/ui/components/presentation";
import {
  customTest,
  historyPeriods,
  inRange,
  rangeBand,
  rangePlace,
  rangeStatus,
  rangeText,
  resultAmount,
  resultHistory,
  resultsByTest,
  resultScale,
  testKey,
  useResultDraft,
  type HistoryPeriod,
  type Result,
} from "@newfront/data/clinical";
import { dayDate, formatDay, shortDate, todayKey } from "@newfront/data/days";
import { useProfile } from "@newfront/data/profile";
import { useRecordEditor } from "@newfront/data/records";
import { ClinicalArt } from "@/components/illustrations";
import { Disclosure } from "@newfront/ui/components/primitives";
import { Select } from "@newfront/ui/components/select";
import { Slider } from "@newfront/ui/components/slider";
import { DatePicker } from "@/components/date-picker";
import { FigureInput } from "@/components/amount";
import { Editor } from "@/features/dashboard/editors";
import { BiologicalAgeCard } from "./biological-age";
import { DeleteRecord, RecordScreen } from "./records";
import { PageHead } from "./shared";
import { TrendChart } from "./trend-chart";

function Status({
  content,
}: {
  content: Pick<ClinicalContent, "value" | "low" | "high">;
}) {
  const range = rangeStatus(content);
  if (!range) return null;
  const Icon = range.series === "inRange" ? CheckIcon : WarningIcon;
  return (
    <span className="range-status" data-series={range.series}>
      <Icon size={13} />
      {range.label}
    </span>
  );
}
/** The range as a band on its scale. */
function RangeBand({ start, end }: { start: number; end: number }) {
  return <b style={{ left: start + "%", right: 100 - end + "%" }} />;
}
/** Where a value falls around its range. */
function RangeBar({ content }: { content: ClinicalContent }) {
  const place = rangePlace(content);
  if (!place) return null;
  return (
    <span
      className="range-bar"
      data-series={rangeStatus(content)!.series}
      aria-hidden="true"
    >
      <RangeBand {...place} />
      <i style={{ left: place.at + "%" }} />
    </span>
  );
}

export function ClinicalPage() {
  const ageMethod = useProfile().data?.ageMethod;
  const editor = useRecordEditor<ClinicalContent>();
  const [opened, setOpened] = useState<string>();
  const { editing } = editor;
  const add = { label: "Add result", run: () => editor.open(null) };
  return (
    <>
      <RecordScreen
        title="Clinical"
        kind="clinical"
        empty={
          <EmptyState
            art={<ClinicalArt />}
            title="No results yet"
            description="Add a blood test to see what is in range and estimate your biological age."
            action={<Button onClick={add.run}>{add.label}</Button>}
          />
        }
      >
        {(records) => {
          const tests = resultsByTest(records);
          const latest = [...tests.values()].map((list) => list[0]!);
          const latestDay = records[0]!.day;
          const history = opened && tests.get(opened);
          return (
            <>
              <PageHead title="Clinical">
                <span>Updated {formatDay(latestDay)}</span>
                <Button size="sm" onClick={add.run}>
                  <PlusIcon size={14} />
                  {add.label}
                </Button>
              </PageHead>
              <div className="hero">
                <Summary latest={latest} onOpen={setOpened} />
                {ageMethod !== "wearable" && <BiologicalAgeCard />}
              </div>
              <div className="result-groups">
                {clinicalGroups.map((group) => {
                  const shown = latest.filter((r) => r.content.group === group);
                  return (
                    !!shown.length && (
                      <section key={group} className="panel">
                        <header className="card-head">
                          <h2 className="card-label">{group}</h2>
                        </header>
                        <ul className="rows">
                          {shown.map((result) => (
                            <li key={result.id}>
                              <ResultRow
                                result={result}
                                latestDay={latestDay}
                                onOpen={setOpened}
                              />
                            </li>
                          ))}
                        </ul>
                      </section>
                    )
                  );
                })}
              </div>
              {history && (
                <History
                  results={history}
                  onClose={() => setOpened(undefined)}
                  onEdit={(result) => {
                    setOpened(undefined);
                    editor.open(result);
                  }}
                />
              )}
            </>
          );
        }}
      </RecordScreen>
      {editing && (
        <ResultEditor
          record={editing.record}
          onSave={editing.save}
          {...editing.props}
        />
      )}
      {editor.deleting && <DeleteRecord {...editor.deleting} />}
    </>
  );
}

function ResultRow({
  result: { day, content },
  latestDay,
  onOpen,
}: {
  result: Result;
  latestDay: string;
  onOpen: (test: string) => void;
}) {
  const status = rangeStatus(content);
  const range = rangeText(content);
  return (
    <button
      className="result-row"
      aria-label={[
        content.name,
        resultAmount(content.value, content.unit),
        status?.label,
      ]
        .filter(Boolean)
        .join(" · ")}
      onClick={() => onOpen(testKey(content))}
    >
      <span>
        <strong>{content.name}</strong>
        {status && (
          <small>
            {status.series === "outsideRange" && (
              <>
                <Status content={content} />
                {range && " · "}
              </>
            )}
            {range}
          </small>
        )}
      </span>
      <RangeBar content={content} />
      <span>
        <span className="value">
          {resultAmount(content.value)} <small>{content.unit}</small>
        </span>
        {day !== latestDay && (
          <time dateTime={day}>{shortDate.format(dayDate(day))}</time>
        )}
      </span>
    </button>
  );
}

/** How many current results are in range, and which are not. */
function Summary({
  latest,
  onOpen,
}: {
  latest: Result[];
  onOpen: (test: string) => void;
}) {
  const { of, within, outside } = inRange(latest);
  return (
    <section className="panel">
      <header className="card-head">
        <h2 className="card-label">In range</h2>
      </header>
      <p className="hero-figure">
        <strong>
          {within}
          <small> of {of}</small>
        </strong>
      </p>
      <div className="night-stages summary-bar" aria-hidden="true">
        {within > 0 && <i data-series="inRange" style={{ flexGrow: within }} />}
        {outside.length > 0 && (
          <i data-series="outsideRange" style={{ flexGrow: outside.length }} />
        )}
      </div>
      <ul className="flagged">
        {outside.map(({ id, content }) => (
          <li key={id}>
            <button onClick={() => onOpen(testKey(content))}>
              <Status content={content} />
              {content.name}
              <span>{resultAmount(content.value, content.unit)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function History({
  results,
  onClose,
  onEdit,
}: {
  results: Result[];
  onClose: () => void;
  onEdit: (result: Result) => void;
}) {
  const [picked, pick] = useState<string>();
  const [period, setPeriod] = useState<HistoryPeriod>("all");
  const { shown, trend, marks } = resultHistory(results, period);
  return (
    <Dialog title={results[0]!.content.name} size="lg" onClose={onClose}>
      <div className="clinical-detail">
        <TrendChart
          label="History"
          selected={picked}
          onSelect={pick}
          actions={
            results.length > 1 && (
              <Select
                variant="ghost"
                aria-label="Date range"
                value={period}
                onValueChange={(v) => {
                  setPeriod(v as HistoryPeriod);
                  pick(undefined);
                }}
                options={historyPeriods}
              />
            )
          }
          {...trend}
        />
        <ul aria-label="Results">
          {shown.map((result) => (
            <li key={result.id}>
              <button
                aria-current={marks(result, picked) ? "date" : undefined}
                onClick={() => onEdit(result)}
              >
                <span>{formatDay(result.day)}</span>
                <span>
                  {resultAmount(result.content.value, result.content.unit)}
                </span>
                <Status content={result.content} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}

function ResultEditor({
  record,
  onSave,
  ...props
}: Omit<Parameters<typeof Editor>[0], "title" | "children" | "onSubmit"> & {
  record: Result | null;
  onSave: (day: string, content: ClinicalContent) => void;
}) {
  const draft = useResultDraft(record);
  const { test, change, value, day, ready, own, reversed } = draft;
  const measure = (
    <div className="figure-rows">
      <label>
        <span>Unit</span>
        <input
          maxLength={20}
          placeholder="None"
          value={test.unit}
          onChange={(e) => change({ unit: e.target.value })}
        />
      </label>
      {(["low", "high"] as const).map((bound) => (
        <label key={bound}>
          <span>{bound === "low" ? "Range from" : "Range to"}</span>
          <FigureInput
            label={bound === "low" ? "Range from" : "Range to"}
            placeholder="None"
            min={-1000000}
            max={1000000}
            value={test[bound] ?? undefined}
            onChange={(next) => change({ [bound]: next ?? null })}
          />
          <small>{test.unit}</small>
        </label>
      ))}
    </div>
  );
  return (
    <Editor
      {...props}
      error={reversed ? "The range must start below its end." : props.error}
      title={record ? "Edit " + record.content.name : "Add result"}
      disabled={!ready || value === undefined || reversed}
      onSubmit={() => {
        const content = draft.content();
        if (content) onSave(day, content);
      }}
    >
      {!record && (
        <Select
          aria-label="Test"
          placeholder="Choose a test"
          value={draft.choice}
          onValueChange={draft.choose}
          options={[
            ...draft.tests.map((t) => ({ value: testKey(t), label: t.name })),
            { value: customTest, label: "Other test…" },
          ]}
        />
      )}
      {own && (
        <Input
          aria-label="Name"
          variant="title"
          placeholder="Test name"
          autoFocus
          required
          pattern=".*\S.*"
          maxLength={60}
          value={test.name}
          onChange={(e) => change({ name: e.target.value })}
        />
      )}
      {ready && (
        <>
          <ResultValue
            // Another test has another scale.
            key={draft.choice}
            test={test}
            value={value}
            onChange={draft.setValue}
            last={draft.last}
            autoFocus={!own}
          />
          <div className="figure-rows">
            <label>
              <span>Date</span>
              <DatePicker
                label="Date"
                max={todayKey()}
                value={day}
                onChange={draft.setDay}
              />
            </label>
            {own && (
              <label>
                <span>Group</span>
                <Select
                  aria-label="Group"
                  value={test.group}
                  onValueChange={(group) =>
                    change({ group: group as ClinicalGroup })
                  }
                  options={clinicalGroups.map((group) => ({
                    value: group,
                    label: group,
                  }))}
                />
              </label>
            )}
          </div>
          {own ? (
            measure
          ) : (
            <Disclosure
              title={
                <>
                  Range on your report
                  <span className="report-range">{rangeText(test)}</span>
                </>
              }
            >
              {measure}
            </Disclosure>
          )}
        </>
      )}
    </Editor>
  );
}
/** The result as a figure to type, over a slider along the test's range. */
function ResultValue({
  test,
  value,
  onChange,
  last,
  autoFocus,
}: {
  test: TestDefinition;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** The latest other result of the same test. */
  last: Result | undefined;
  autoFocus: boolean;
}) {
  const [problem, setProblem] = useState<string>();
  const guide = value ?? last?.content.value;
  const range = value === undefined ? null : rangeStatus({ ...test, value });
  const scale = resultScale(test, guide);
  return (
    <div className="amount result-value" data-series={range?.series}>
      <div className="amount-figure">
        <div>
          <label>
            <FigureInput
              label="Result"
              value={value}
              onChange={onChange}
              onProblem={setProblem}
              min={-1000000}
              max={1000000}
              placeholder={last ? resultAmount(last.content.value) : "0"}
              required
              autoFocus={autoFocus}
            />
            <span>{test.unit}</span>
          </label>
          <small role="status" data-problem={value === undefined && !!problem}>
            {value !== undefined ? (
              <Status content={{ ...test, value }} />
            ) : (
              (problem ??
              (last &&
                `Last ${resultAmount(last.content.value, last.content.unit)} on ${shortDate.format(dayDate(last.day))}`))
            )}
          </small>
        </div>
      </div>
      {scale && (
        <Slider
          size="lg"
          aria-label="Result"
          value={guide ?? (scale.from + scale.to) / 2}
          onValueChange={(next) => onChange(roundAmount(next))}
          min={scale.from}
          max={scale.to}
          step={scale.step}
          text={(n) => resultAmount(roundAmount(n), test.unit)}
        >
          <RangeBand {...rangeBand(test, scale)} />
        </Slider>
      )}
    </div>
  );
}
