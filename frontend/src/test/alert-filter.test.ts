import { describe, expect, it } from "vitest";
import { filterAlerts } from "@/lib/api";
import { demoAlerts } from "@/lib/demo-data";

describe("filterAlerts", () => {
  it("returns only alerts of the chosen severity", () => {
    const r = filterAlerts(demoAlerts, { severity: "critical", pageSize: 100 });
    expect(r.items.every((a) => a.severity === "critical")).toBe(true);
  });
  it("paginates 10 per page", () => {
    expect(filterAlerts(demoAlerts, { page: 1 }).items).toHaveLength(10);
  });
});
