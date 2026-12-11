import { expect, it } from "vitest";
import {
  isMaintenancePage,
  maintenanceDefaults,
  maintenanceSchema,
  renderMaintenance,
} from "./maintenance";

it("maintenance is off by default", () =>
  expect(maintenanceSchema.parse(maintenanceDefaults).enabled).toBe(false));
it.each([
  "/",
  "/shop",
  "/product/rim-drive-electric-outboard-motor-11-0-kw",
  "/category/electrical",
  "/cart",
  "/checkout",
  "/not-a-page",
  "/old-page.html",
])("pauses public document %s", (path) =>
  expect(isMaintenancePage(path, "GET", "router")).toBe(true),
);
it.each([
  "/admin",
  "/admin/login",
  "/admin/settings",
  "/admin-recovery",
  "/admin-device-approve",
  "/api/public/order",
  "/auth/callback",
  "/local-sb/rest/v1/products",
  "/_serverFn/abc",
  "/images/logo.jpg",
  "/uploads/a",
  "/assets/file.js",
  "/sitemap.xml",
])("keeps staff, services and assets reachable: %s", (path) =>
  expect(isMaintenancePage(path, "GET", "router")).toBe(false),
);
it("does not intercept form submissions or server functions", () => {
  expect(isMaintenancePage("/checkout", "POST", "router")).toBe(false);
  expect(isMaintenancePage("/", "GET", "serverFn")).toBe(false);
});
it("validates saved text and a real boolean", () => {
  expect(maintenanceSchema.safeParse({ ...maintenanceDefaults, enabled: "false" }).success).toBe(
    false,
  );
  expect(maintenanceSchema.safeParse({ ...maintenanceDefaults, title: "" }).success).toBe(false);
});
it("renders edited text safely", () => {
  const html = renderMaintenance({ ...maintenanceDefaults, title: "<script>alert(1)</script>" });
  expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  expect(html).not.toContain("<script>alert(1)</script>");
});
