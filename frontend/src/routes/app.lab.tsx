import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type DragEvent } from "react";
import { FileSpreadsheet, Info, Loader2, Upload } from "lucide-react";
import { analyzeCsvReal } from "@/lib/backend";
import { ErrorState, PageHeader, Panel, StatCard, EmptyState } from "@/components/ids/common";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/lab")({
  head: () => ({ meta: [{ title: "Traffic analysis lab — InduShield AI" }] }),
  component: Lab,
});

const MAX_BYTES = 10 * 1024 * 1024;

function Lab() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const analyze = useMutation({ mutationFn: analyzeCsvReal });

  const handle = (file?: File) => {
    setFileError(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) return setFileError("Please choose a .csv file.");
    if (file.size > MAX_BYTES) return setFileError("File is larger than 10 MB.");
    analyze.mutate(file);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    handle(e.dataTransfer.files[0]);
  };
  const r = analyze.data;

  return (
    <>
      <PageHeader
        title="Traffic analysis lab"
        description="Upload network flow records (CSV). Predictions come from the trained Random Forest model on the Python backend."
      />

      <Panel>
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          className={cn("flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-12 text-center transition-colors", drag ? "border-primary bg-primary/5" : "border-border")}
        >
          <Upload className="h-8 w-8 text-primary" aria-hidden />
          <p className="mt-3 font-medium text-foreground">Drag a CSV file here</p>
          <p className="mt-1 text-sm text-muted-foreground">Must contain the same columns the model was trained on. Max 10 MB.</p>
          <input ref={inputRef} type="file" accept=".csv,text/csv" className="sr-only" id="csv-upload" onChange={(e) => handle(e.target.files?.[0])} />
          <Button className="mt-4" onClick={() => inputRef.current?.click()} disabled={analyze.isPending}>
            {analyze.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSpreadsheet className="mr-2 h-4 w-4" />}
            Choose file
          </Button>
          {fileError && <p role="alert" className="mt-3 text-sm text-destructive">{fileError}</p>}
        </div>
      </Panel>

      <div className="mt-6">
        {analyze.isError ? (
          <ErrorState message={(analyze.error as Error).message} />
        ) : !r ? (
          <Panel><EmptyState title="No analysis yet" description="Results will appear here after you upload a file." /></Panel>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-4">
              <StatCard label="File" value={<span className="truncate text-base">{r.fileName}</span>} />
              <StatCard label="Rows analyzed" value={r.rows_analyzed.toLocaleString()} />
              <StatCard label="Flagged flows" value={r.predicted_attacks.toLocaleString()} hint="Need investigation" tone="danger" />
              <StatCard label="Predicted normal" value={r.predicted_normal.toLocaleString()} />
            </div>

            <div className="flex gap-3 rounded-lg border border-info/40 bg-info/10 p-4 text-sm text-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden />
              <p>
                Real predictions from the saved Random Forest model. {r.note} The score column is the
                model score, not a probability.
              </p>
            </div>

            <Panel title={`Flagged flows (showing first ${r.flagged_preview.length})`}>
              {r.flagged_preview.length === 0 ? (
                <EmptyState title="Nothing flagged" description="The model did not flag any rows in this file." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr>
                        {["Row", "Time (ts)", "Source IP", "Destination IP", "Protocol", "Dest port", "Model score"].map((h) => (
                          <th key={h} className="whitespace-nowrap border-b border-border px-3 py-2 text-left font-medium text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {r.flagged_preview.map((f) => (
                        <tr key={f.row} className="border-b border-border/60">
                          <td className="px-3 py-2 font-mono">{f.row}</td>
                          <td className="px-3 py-2 font-mono">{f.ts ?? "—"}</td>
                          <td className="px-3 py-2 font-mono">{f.src_ip ?? "—"}</td>
                          <td className="px-3 py-2 font-mono">{f.dst_ip ?? "—"}</td>
                          <td className="px-3 py-2 font-mono">{f.proto ?? "—"}</td>
                          <td className="px-3 py-2 font-mono">{f.dst_port ?? "—"}</td>
                          <td className="px-3 py-2 font-mono">{f.attack_score ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}