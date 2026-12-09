import { createFileRoute } from "@tanstack/react-router";
import { servePage } from "@/legacy/serve";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Captain Marine | Marine Equipment & Spare Parts Dubai, UAE" },
      { name: "description", content: "Marine equipment, boat accessories, engines, lighting and genuine spare parts from Captain Marine Hardware Trading FZE in Dubai, UAE." },
      { property: "og:title", content: "Captain Marine | Marine Equipment & Spare Parts Dubai, UAE" },
      { property: "og:description", content: "Marine equipment, boat accessories, engines, lighting and genuine spare parts from Captain Marine Hardware Trading FZE in Dubai, UAE." },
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
