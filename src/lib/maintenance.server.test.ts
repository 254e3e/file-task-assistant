import { expect, it, vi } from "vitest";
const { db, state } = vi.hoisted(() => ({ state: { enabled: false }, db: { from: vi.fn() } }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
import { maintenanceResponse } from "./maintenance.server";
db.from.mockImplementation(() => ({
  select: () => ({
    eq: () => ({
      eq: () => ({
        maybeSingle: async () => ({
          data: { data: { value: { enabled: state.enabled } } },
          error: null,
        }),
      }),
    }),
  }),
}));
it("on shows maintenance with temporary/no-cache headers; off immediately restores storefront", async () => {
  const req = new Request("https://store.test/shop");
  state.enabled = true;
  const on = await maintenanceResponse(req, "/shop", "router");
  expect(on?.status).toBe(503);
  expect(on?.headers.get("cache-control")).toBe("no-store");
  expect(on?.headers.get("retry-after")).toBe("300");
  expect(await on?.text()).toContain("Maintenance mode");
  state.enabled = false;
  expect(await maintenanceResponse(req, "/shop", "router")).toBeNull();
});
it("keeps admin reachable without reading availability", async () => {
  db.from.mockClear();
  expect(
    await maintenanceResponse(
      new Request("https://store.test/admin/settings"),
      "/admin/settings",
      "router",
    ),
  ).toBeNull();
  expect(db.from).not.toHaveBeenCalled();
});
