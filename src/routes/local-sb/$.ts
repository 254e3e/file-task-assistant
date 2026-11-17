import { createFileRoute } from "@tanstack/react-router";
import { serveData } from "@/legacy/serve";

// Public, read-only catalog data for the original site. Writes are refused.
const handle = ({ request }: { request: Request }) => serveData(request);

export const Route = createFileRoute("/local-sb/$")({
  server: {
    handlers: { GET: handle, HEAD: handle, OPTIONS: handle, POST: handle, PATCH: handle, DELETE: handle },
  },
});
