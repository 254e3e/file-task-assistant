import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const textEditTestQuery = queryOptions({
  queryKey: ["site-text", "text_edit_test"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("site_texts")
      .select("value")
      .eq("key", "text_edit_test")
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data?.value ?? "";
  },
});

export const Route = createFileRoute("/text-edit-test")({
  loader: ({ context }) => context.queryClient.ensureQueryData(textEditTestQuery),
  head: () => ({
    meta: [
      { title: "Text edit test" },
      { name: "description", content: "Standalone text editing test page." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Text edit test" },
      { property: "og:description", content: "Standalone text editing test page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

// Standalone direct-only route. No navigation links point here.
function Index() {
  const { data: text } = useSuspenseQuery(textEditTestQuery);

  return (
    <main className="flex min-h-screen w-full items-center justify-center px-4">
      <p className="text-[60px] leading-[60px] font-bold" dir="ltr">{text}</p>
    </main>
  );
}
