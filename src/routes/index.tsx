import { createFileRoute } from "@tanstack/react-router";
import { servePage } from "@/legacy/serve";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Captain Marine | Marine Equipment UAE" },
      { name: "description", content: "Marine equipment, boat accessories and genuine spare parts." },
      { property: "og:title", content: "Captain Marine | Marine Equipment UAE" },
      { property: "og:description", content: "Your trusted source for marine equipment and genuine spare parts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  server: {
    handlers: {
      GET: ({ request }) => { const url=new URL(request.url); return servePage(url.pathname,url.searchParams); },
    },
  },
});
