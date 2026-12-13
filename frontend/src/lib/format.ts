export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

export const fmtNumber = (n: number) => n.toLocaleString();
export const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
