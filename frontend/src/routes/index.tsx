import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Brain, Cpu, Eye, FileSearch, Network, ShieldAlert, Upload } from "lucide-react";
import { Logo } from "@/components/ids/Logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "InduShield AI — AI-Driven Intrusion Detection for Industrial IoT" },
      { name: "description", content: "Monitor industrial network activity, detect suspicious behavior with an AI/ML engine, and investigate security alerts." },
      { property: "og:title", content: "InduShield AI — AI-Driven Intrusion Detection" },
      { property: "og:description", content: "AI-assisted intrusion detection and alert investigation for Industrial IoT networks." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: Network, title: "Network visibility", text: "Track traffic volume, protocols, and device health across OT zones." },
  { icon: Brain, title: "AI/ML detection engine", text: "Supervised and anomaly-based models score flows on a Python backend." },
  { icon: ShieldAlert, title: "Prioritized alerts", text: "Severity labels, scores, and status workflows keep triage focused." },
  { icon: FileSearch, title: "Explainable findings", text: "See the traffic features and baselines that drove each detection." },
  { icon: Cpu, title: "Device inventory", text: "PLCs, HMIs, RTUs, sensors and gateways with risk and alert context." },
  { icon: Upload, title: "Traffic analysis lab", text: "Upload flow CSVs for offline analysis by the detection service." },
];

const steps = [
  ["Collect", "Flow records from industrial protocols (Modbus, DNP3, MQTT, OPC UA)."],
  ["Extract", "Feature vectors: rates, sizes, ports, durations, command ratios."],
  ["Detect", "Models score each window and flag deviations from baseline."],
  ["Investigate", "Operators review evidence, update status, and document actions."],
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link to="/login">Sign in</Link></Button>
          <Button asChild><Link to="/signup">Get started</Link></Button>
        </div>
      </header>

      <section className="relative overflow-hidden" style={{ backgroundImage: "var(--gradient-hero)" }}>
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
          <p className="text-sm font-medium text-primary">For authorized industrial security operators</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-tight text-foreground sm:text-5xl">
            AI-Driven Intrusion Detection System for Industrial IoT Networks
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
            Monitor network activity, identify suspicious behavior with machine-learning detection, and investigate
            alerts with the evidence you need — in one focused console.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/signup">Get started <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/login">Sign in</Link></Button>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">The problem</h2>
          <p className="mt-3 text-muted-foreground">
            Industrial networks connect PLCs, sensors, and SCADA systems that were never designed for today's threat
            landscape. Signature-based tools miss novel attacks, and legacy protocols carry no authentication — so
            reconnaissance, command injection, and denial-of-service can go unnoticed until operations are affected.
          </p>
        </div>
        <div>
          <h2 className="text-2xl font-semibold text-foreground">The proposed solution</h2>
          <p className="mt-3 text-muted-foreground">
            A dedicated detection pipeline learns normal behavior per device and protocol, scores traffic with
            supervised and anomaly-detection models, and surfaces explainable alerts that operators can triage,
            investigate, and audit.
          </p>
        </div>
      </section>

      <section className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold text-foreground">Key features</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="rounded-xl border border-border bg-card p-5">
                <f.icon className="h-5 w-5 text-primary" aria-hidden />
                <h3 className="mt-3 font-semibold text-foreground">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-semibold text-foreground">How it works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-4">
          {steps.map(([t, d], i) => (
            <li key={t} className="rounded-xl border border-border p-5">
              <span className="font-mono text-xs text-primary">0{i + 1}</span>
              <p className="mt-2 font-semibold text-foreground">{t}</p>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-xl border border-primary/30 bg-primary/5 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Eye className="h-5 w-5 text-primary" aria-hidden />
            <p className="text-sm text-foreground">This preview runs on clearly labelled simulated demo data.</p>
          </div>
          <Button asChild><Link to="/signup">Open the console</Link></Button>
        </div>
      </section>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        InduShield AI · Intended for authorized personnel only
      </footer>
    </div>
  );
}
