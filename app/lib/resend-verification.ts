"use server";

import { revalidatePath } from "next/cache";
import { adminFetch } from "@/app/lib/admin-api";

export interface ResendResult {
  ok: boolean;
  message: string;
}

// Each answer of POST /v1/admin/users/:id/resend-verification, said plainly.
const FAILURES: Record<number, string> = {
  401: "Your dashboard session ended. Sign in again and retry.",
  404: "Not available: the account is gone, or this server can't resend for admins yet.",
  409: "This server has no mail transport, so nothing was sent.",
  502: "The mail provider refused it. Nothing reached the user.",
};

/**
 * Sends a fresh verification link. Returns what happened instead of throwing:
 * every outcome is something the admin should read, none of them breaks the page.
 */
export async function resendVerificationAction(userId: string): Promise<ResendResult> {
  let res: Response;
  try {
    res = await adminFetch(`/v1/admin/users/${encodeURIComponent(userId)}/resend-verification`, {
      method: "POST",
    });
  } catch {
    return { ok: false, message: "The Voltius server could not be reached. Nothing was sent." };
  }
  if (!res.ok) {
    return { ok: false, message: FAILURES[res.status] ?? `The server answered ${res.status}.` };
  }
  const body = (await res.json().catch(() => ({}))) as { status?: string };
  // Not /admin/email: a sent link clears the bounce, so the row would vanish
  // there together with this message. It drops off on the next visit.
  revalidatePath(`/admin/users/${userId}`);
  return body.status === "already_verified"
    ? { ok: true, message: "The user already confirmed this address. Nothing sent." }
    : { ok: true, message: "Sent a new verification link." };
}
