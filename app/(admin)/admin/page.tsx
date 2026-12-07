import { adminFetch } from "@/app/lib/admin-api";
import { ServerUnreachable } from "@/app/components/ui";
import type { OverviewResponse } from "@/app/lib/admin-client";
import { HomeDashboard } from "./HomeDashboard";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  let data: OverviewResponse | null = null;
  let fetchError: string | null = null;
  try {
    const res = await adminFetch("/v1/admin/overview");
    if (res.ok) {
      data = await res.json();
    } else {
      const body = await res.text().catch(() => "");
      fetchError = `API returned ${res.status}: ${body || res.statusText}`;
    }
  } catch (e) {
    fetchError = `Network error: ${e instanceof Error ? e.message : String(e)}`;
  }

  if (fetchError || !data) {
    return (
      <ServerUnreachable detail={fetchError ?? "No data."} />
    );
  }

  return <HomeDashboard initialData={data} />;
}
