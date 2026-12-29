import { toCsv } from "@/app/lib/csv";
import { churnRange, loadChurn } from "../churn-data";

// Under /admin, so the middleware already requires a signed-in admin.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const range = churnRange({ from: params.get("from") ?? undefined, to: params.get("to") ?? undefined });
  const events = await loadChurn(range);
  if (!events) return new Response("The Voltius server did not return churn events.", { status: 502 });

  const csv = toCsv(events, [
    { header: "created_at", value: (e) => e.created_at },
    { header: "user_id", value: (e) => e.user_id },
    { header: "from_tier", value: (e) => e.from_tier },
    { header: "to_tier", value: (e) => e.to_tier },
    { header: "reason", value: (e) => e.reason },
    { header: "id", value: (e) => e.id },
  ]);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="churn-${range.from}-to-${range.to}.csv"`,
      "cache-control": "no-store",
    },
  });
}
