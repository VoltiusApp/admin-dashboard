"use server";

import { revalidatePath } from "next/cache";
import { adminFetch } from "@/app/lib/admin-api";
import { describeRefusal } from "./copy";

export interface SaveState {
  error: string | null;
  /** The setting the server refused, so its field can be marked. */
  errorKey: string | null;
  /** Changes on every successful save, so the form can say so once and start from the new values. */
  savedAt: number | null;
}

const refused = (error: string, errorKey: string | null = null): SaveState => ({ error, errorKey, savedAt: null });

/** `values` maps a setting's key to its new value, `null` removing the saved one. */
export async function saveSettingsAction(_prev: SaveState, values: unknown): Promise<SaveState> {
  const valid =
    typeof values === "object" &&
    values !== null &&
    !Array.isArray(values) &&
    Object.values(values).every((v) => v === null || typeof v === "string");
  if (!valid) return refused("The form sent something the dashboard could not read.");
  if (Object.keys(values).length === 0) return refused("Nothing changed.");

  let res: Response;
  try {
    res = await adminFetch("/v1/admin/settings", { method: "PUT", body: JSON.stringify({ values }) });
  } catch (e) {
    return refused(`Could not reach the Voltius server: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    return refused(describeRefusal(res.status, body), typeof body?.key === "string" ? body.key : null);
  }
  revalidatePath("/admin/settings");
  revalidatePath("/admin/system");
  return { error: null, errorKey: null, savedAt: Date.now() };
}
