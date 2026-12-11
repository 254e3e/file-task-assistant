import {
  isMaintenancePage,
  maintenanceDefaults,
  maintenanceSchema,
  renderMaintenance,
} from "./maintenance";

export async function maintenanceResponse(
  request: Request,
  pathname: string,
  handlerType: string,
): Promise<Response | null> {
  if (!isMaintenancePage(pathname, request.method, handlerType)) return null;
  // Read exactly one setting on every document request; no stale per-process flag on either host.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result = await supabaseAdmin
    .from("catalog_items")
    .select("data")
    .eq("kind", "site_settings")
    .eq("id", "maintenance")
    .maybeSingle();
  if (result.error) throw new Error("Website availability setting could not be read.");
  const row = result.data?.data;
  const value = row && typeof row === "object" && !Array.isArray(row) ? row["value"] : undefined;
  const settings = maintenanceSchema.parse({
    ...maintenanceDefaults,
    ...maintenanceSchema.partial().parse(value ?? {}),
  });
  if (!settings.enabled) return null;
  return new Response(request.method === "HEAD" ? null : renderMaintenance(settings), {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "retry-after": "300",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}
