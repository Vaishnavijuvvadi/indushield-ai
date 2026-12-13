import { ShieldCheck } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary ring-1 ring-primary/30">
        <ShieldCheck className="h-4.5 w-4.5" aria-hidden />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-sm font-semibold text-foreground">InduShield AI</span>
          <span className="block text-[11px] text-muted-foreground">AI-Driven Intrusion Detection</span>
        </span>
      )}
    </span>
  );
}
