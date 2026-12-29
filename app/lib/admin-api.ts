import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { SESSION_COOKIE, verifySession } from "@/app/lib/session";

export const API_URL = process.env.ADMIN_API_URL ?? "http://localhost:8080";
const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "";

/** The signed-in admin's email, or null when the session doesn't verify. */
export async function adminSessionEmail(): Promise<string | null> {
  const cookieStore = await cookies();
  return verifySession(cookieStore.get(SESSION_COOKIE)?.value);
}

/** Backend auth headers for the signed-in admin, or null when the session doesn't verify. */
export async function adminAuthHeaders(): Promise<Headers | null> {
  const email = await adminSessionEmail();
  if (!email) return null;
  return new Headers({ "X-Admin-Key": ADMIN_SECRET, "X-Admin-Email": email });
}

export function unauthorized(): Response {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export async function adminFetch(
  path: string,
  init?: RequestInit
): Promise<Response> {
  const auth = await adminAuthHeaders();
  if (!auth) return unauthorized();
  const headers = new Headers({ "Content-Type": "application/json" });
  new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
  auth.forEach((value, key) => headers.set(key, value));
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}

/**
 * GET an admin endpoint. `missing` means the server predates it (404 on a list
 * route); `error` covers every other failure.
 */
export async function adminGet<T>(path: string): Promise<{ data: T } | { missing: true } | { error: string }> {
  try {
    const res = await adminFetch(path);
    if (res.status === 404) return { missing: true };
    if (!res.ok) return { error: `${res.status} ${res.statusText}` };
    return { data: (await res.json()) as T };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * A write to the admin API from a server action. Throws on failure so the
 * route's error boundary shows it instead of the change looking saved, then
 * refreshes `revalidate`. `alsoOk` lists statuses that already mean the change
 * is in place, e.g. 404 for something that is already gone.
 */
export async function adminMutate(
  path: string,
  init: RequestInit,
  { alsoOk = [], revalidate }: { alsoOk?: number[]; revalidate: string }
): Promise<void> {
  const res = await adminFetch(path, init);
  if (!res.ok && !alsoOk.includes(res.status)) {
    throw new Error(`${init.method ?? "GET"} ${path} failed: ${res.status}`);
  }
  revalidatePath(revalidate);
}
