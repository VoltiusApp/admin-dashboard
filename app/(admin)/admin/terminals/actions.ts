"use server";

import { adminMutate } from "@/app/lib/admin-api";

/** Ends a running shared terminal session; 404 means it already ended. */
export async function endTerminalSessionAction(sessionId: string) {
  await adminMutate(
    `/v1/admin/terminal-sessions/${encodeURIComponent(sessionId)}`,
    { method: "DELETE" },
    { alsoOk: [404], revalidate: "/admin/terminals" }
  );
}
