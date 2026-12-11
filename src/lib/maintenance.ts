import { z } from "zod";
import { BRAND_ICON_HTML } from "./brand-icons";

export const maintenanceDefaults = {
  enabled: false,
  title: "We're making things shipshape.",
  message:
    "Our website is temporarily undergoing maintenance. Thank you for your patience — please check back soon.",
};
export const maintenanceSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(600),
});
export type MaintenanceSettings = z.infer<typeof maintenanceSchema>;

/** Only storefront documents pause. Staff, callbacks, APIs and static files stay reachable. */
export function isMaintenancePage(path: string, method: string, handlerType: string) {
  if (handlerType !== "router" || !["GET", "HEAD"].includes(method)) return false;
  if (
    /^\/(?:admin(?:\/|$|-)|api(?:\/|$)|_serverFn(?:\/|$)|local-sb(?:\/|$)|auth(?:\/|$)|assets(?:\/|$)|images(?:\/|$)|uploads(?:\/|$)|cdn(?:\/|$)|__|@)/.test(
      path,
    )
  )
    return false;
  return !/\.(?:js|mjs|css|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4|webm|mp3|wav|pdf|zip|json|xml|txt|webmanifest)$/i.test(
    path,
  );
}
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

export function renderMaintenance(settings: MaintenanceSettings) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Maintenance | Captain Marine UAE</title><meta name="description" content="Captain Marine is temporarily undergoing website maintenance."><meta property="og:title" content="Maintenance | Captain Marine UAE"><meta property="og:description" content="Captain Marine is temporarily undergoing website maintenance."><meta property="og:type" content="website"><meta name="twitter:card" content="summary">${BRAND_ICON_HTML}<style>
*{box-sizing:border-box}body{margin:0;background:#f3f6f9;color:#0b2542;font-family:Arial,Helvetica,sans-serif;min-height:100svh;display:grid;place-items:center;padding:32px 20px}.shell{width:min(1040px,100%);background:white;border-radius:24px;box-shadow:0 24px 80px #0b254212;overflow:hidden;border:1px solid #e0e7ef}.brand{padding:28px 38px;border-bottom:1px solid #edf0f4;display:flex;align-items:center;justify-content:space-between;gap:16px}.brand img{width:190px;height:64px;object-fit:contain}.status{font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;display:flex;gap:9px;align-items:center}.status:before{content:'';background:#f97905;width:8px;height:8px;border-radius:50%}.content{display:grid;grid-template-columns:1.2fr 1fr;align-items:center;gap:36px;padding:64px 48px}.eyebrow{color:#bc5000;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase}h1{font-size:clamp(32px,4vw,48px);line-height:1.12;letter-spacing:-1.8px;margin:20px 0;overflow-wrap:anywhere}p{color:#617185;line-height:1.8;font-size:15px;white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 28px}.check{display:inline-flex;align-items:center;gap:18px;background:#f97905;color:#fff;padding:15px 22px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:700}.check:focus-visible,.staff:focus-visible{outline:3px solid #164f85;outline-offset:5px}.illustration{aspect-ratio:1;max-width:350px;width:100%;margin:auto;background:#f2f6fa;border-radius:50%;display:grid;place-items:center;position:relative}.illustration:before{content:'';position:absolute;inset:22px;border:1px dashed #becddd;border-radius:50%}.illustration svg{width:78%;height:78%;z-index:1}.tag{position:absolute;bottom:21px;background:white;border:1px solid #e0e7ef;box-shadow:0 8px 25px #0b254210;border-radius:8px;padding:12px 18px;font-size:11px;font-weight:700;letter-spacing:1px}.foot{background:#fafbfd;border-top:1px solid #edf0f4;display:flex;justify-content:space-between;gap:16px;padding:22px 38px;color:#728197;font-size:11px}.staff{color:#536981;text-decoration:none} @media(max-width:640px){body{padding:16px 12px}.brand{padding:20px}.brand img{width:145px;height:49px}.status{font-size:9px;letter-spacing:.5px}.content{padding:30px 24px;gap:32px;grid-template-columns:1fr}.illustration{max-width:235px;grid-row:1}h1{letter-spacing:-1px}.foot{padding:20px;flex-wrap:wrap}.shell{border-radius:18px}} @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
</style></head><body><main class="shell"><header class="brand"><img src="/images/captain-marine-logo.jpg" alt="Captain Marine UAE" width="190" height="64"><span class="status">Maintenance mode</span></header><section class="content"><div><span class="eyebrow">A short pause. A better voyage.</span><h1>${escape(settings.title)}</h1><p>${escape(settings.message)}</p><a class="check" href="">Check again <span aria-hidden="true">↻</span></a></div><div class="illustration" aria-hidden="true"><svg viewBox="0 0 260 260" fill="none"><circle cx="130" cy="130" r="94" fill="white" stroke="#dae4ee" stroke-width="2"/><circle cx="130" cy="130" r="70" stroke="#e1e9f1" stroke-width="12"/><path d="M130 35v14M130 211v14M35 130h14M211 130h14" stroke="#0b2542" stroke-width="3" stroke-linecap="round"/><path d="m130 64 22 66-22 66-22-66z" fill="#f97905"/><path d="m130 64 22 66h-22z" fill="#ffab60"/><path d="m130 196-22-66h22z" fill="#0b2542"/><circle cx="130" cy="130" r="12" fill="white" stroke="#0b2542" stroke-width="4"/><path d="M45 195c12-11 24 11 36 0s24 11 36 0M156 210c12-11 24 11 36 0s24 11 36 0" stroke="#aec4d9" stroke-width="3" stroke-linecap="round"/></svg><span class="tag">TUNING UP FOR YOUR NEXT VOYAGE</span></div></section><footer class="foot"><span>CAPTAIN MARINE · UAE</span><a class="staff" href="/admin/login">Staff access →</a></footer></main></body></html>`;
}
