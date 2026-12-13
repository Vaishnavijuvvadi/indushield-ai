import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getRealMetrics } from "@/lib/backend";
   import { fmtNumber } from "@/lib/format";

   const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
import { ErrorState, LoadingState, PageHeader, Panel, StatCard } from "@/components/ids/common";

export const Route = createFileRoute("/app/model")({
  head: () => ({ meta: [{ title: "Model performance — InduShield AI" }] }),
  component: ModelPage,
});

function ModelPage() {
  const q = useQuery({ queryKey: ["real-model-metrics"], queryFn: getRealMetrics });
  if (q.isPending) return <LoadingState label="Loading evaluation metrics…" />;
  if (q.isError) return <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />;

  const data = q.data;
  const m = data.metrics ?? data;
  const cm = m.confusion_matrix ?? data.confusion_matrix ?? {};
  const tp = cm.true_positive ?? 0;
  const fn = cm.false_negative ?? 0;
  const fp = cm.false_positive ?? 0;
  const tn = cm.true_negative ?? 0;
  const top: { feature: string; importance: number }[] = m.top_10_features ?? data.top_10_features ?? [];
  const warning: string | undefined = data.suspiciously_perfect_warning ?? m.suspiciously_perfect_warning;
  const maxImp = Math.max(...top.map((t) => t.importance), 0.0001);

  const cells = [
    { label: "True positive", sub: "Attack → flagged", v: tp, cls: "bg-low/15 text-low" },
    { label: "False negative", sub: "Attack → missed", v: fn, cls: "bg-critical/15 text-critical" },
    { label: "False positive", sub: "Normal → flagged", v: fp, cls: "bg-high/15 text-high" },
    { label: "True negative", sub: "Normal → passed", v: tn, cls: "bg-primary/10 text-primary" },
  ];

  return (
    <>
      <PageHeader
        title="AI model performance"
        description={`${data.model?.type ?? "Random Forest"} · real results on ${fmtNumber(data.test_rows ?? 0)} held-out test rows (normal vs scanning traffic only)`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Precision" value={pct(m.precision)} />
        <StatCard label="Recall" value={pct(m.recall)} />
        <StatCard label="F1-score" value={pct(m.f1)} />
        <StatCard label="Accuracy" value={pct(m.accuracy)} />
        <StatCard label="False-positive rate" value={pct(m.false_positive_rate)} tone="warn" hint={`${fmtNumber(fp)} normal flows flagged`} />
      </div>

      {warning && (
        <div className="mt-6 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm text-foreground">
          <p className="font-medium">Honesty note</p>
          <p className="mt-1">{warning}</p>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Confusion matrix (test set)">
          <div className="grid grid-cols-[auto_1fr_1fr] gap-2 text-sm">
            <div />
            <div className="text-center text-xs text-muted-foreground">Predicted attack</div>
            <div className="text-center text-xs text-muted-foreground">Predicted normal</div>
            <div className="flex items-center text-xs text-muted-foreground [writing-mode:vertical-rl] rotate-180">Actual attack</div>
            {cells.slice(0, 2).map((x) => <MatrixCell key={x.label} {...x} />)}
            <div className="flex items-center text-xs text-muted-foreground [writing-mode:vertical-rl] rotate-180">Actual normal</div>
            {cells.slice(2).map((x) => <MatrixCell key={x.label} {...x} />)}
          </div>
        </Panel>

        <Panel title="Top 10 features the model relies on">
          <ul className="space-y-2 text-xs">
            {top.map((t) => (
              <li key={t.feature}>
                <div className="flex justify-between font-mono">
                  <span>{t.feature}</span>
                  <span>{t.importance.toFixed(3)}</span>
                </div>
                <div className="mt-1 h-2 rounded bg-muted">
                  <div className="h-2 rounded bg-primary" style={{ width: `${(t.importance / maxImp) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

function MatrixCell({ label, sub, v, cls }: { label: string; sub: string; v: number; cls: string }) {
  return (
    <div className={`rounded-lg p-4 text-center ${cls}`}>
      <p className="font-display text-2xl font-semibold">{fmtNumber(v)}</p>
      <p className="mt-1 text-xs font-medium">{label}</p>
      <p className="text-[11px] opacity-80">{sub}</p>
    </div>
  );
}