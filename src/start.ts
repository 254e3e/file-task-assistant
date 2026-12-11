import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Admin pages (login included) load only on approved devices; others get a plain 404 and the attempt is recorded
// as an access request. Checked on the server for every admin page request, not just hidden in the browser.
const adminDeviceGate = createMiddleware().server(async ({ next, request, pathname, handlerType }) => {
  if (handlerType !== "router" || !["GET", "HEAD"].includes(request.method)) return next();
  const { isAdminPagePath } = await import("./lib/admin/device-access");
  if (!isAdminPagePath(pathname)) return next();
  const { gateAdminPage } = await import("./lib/admin/device-access.server");
  let gate: { allow: boolean; setCookie?: string };
  try {
    gate = await gateAdminPage(request);
  } catch (error) {
    console.error(error);
    gate = { allow: false };
  }
  if (!gate.allow) {
    const headers = new Headers({ "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" });
    if (gate.setCookie) headers.append("set-cookie", gate.setCookie);
    return new Response(adminNotFoundPage, { status: 404, headers });
  }
  const result = await next();
  if (gate.setCookie) result.response.headers.append("set-cookie", gate.setCookie);
  result.response.headers.set("cache-control", "no-store");
  return result;
});

const adminNotFoundPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Page not found</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:Arial,Helvetica,sans-serif;background:#fff;color:#202b33;text-align:center;padding:24px}h1{font-size:72px;margin:0;color:#ed7818}p{color:#63717b}a{display:inline-block;margin-top:12px;background:#ed7818;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:700}</style></head><body><main><h1>404</h1><p>Sorry, the page you are looking for does not exist.</p><a href="/">Back to home</a></main></body></html>`;

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

const maintenanceGate = createMiddleware().server(async ({ next, request, pathname, handlerType }) => {
  const { maintenanceResponse } = await import('./lib/maintenance.server');
  return await maintenanceResponse(request, pathname, handlerType) ?? next();
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// Enabling Lovable Cloud adds functionMiddleware: [attachSupabaseAuth], the bearer token that
// requireSupabaseAuth server functions need. Add it by hand only if Lovable Cloud or a
// user-managed Supabase project is connected, no middleware here sets Authorization, and the
// project did not intentionally replace it.
export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, csrfMiddleware, adminDeviceGate, maintenanceGate],
}));
