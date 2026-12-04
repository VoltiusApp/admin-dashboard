import Image from "next/image";
import {
  buttonClass,
  Eyebrow,
  Field,
  INPUT_CLASS,
  Notice,
} from "@/app/components/ui";
import { loginAction } from "./actions";

const ERROR_MESSAGES: Record<string, string> = {
  credentials: "Invalid email or password.",
  not_admin: "This account does not have admin access.",
  config: "Login is not configured: set ADMIN_SECRET and ADMIN_PASSWORD.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const errorMsg = error ? (ERROR_MESSAGES[error] ?? "Login failed.") : null;

  return (
    <main className="relative min-h-screen flex items-center justify-center px-4 overflow-hidden isolate">
      {/* Same backdrop as the portal's sign-in card. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-cyan-500/8 rounded-full blur-[120px]" />
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      </div>

      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <Image src="/logo.png" alt="" width={32} height={32} priority />
          <span className="text-white font-semibold text-lg">Voltius</span>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-8 shadow-[0_0_60px_rgba(6,182,212,0.04)]">
          <Eyebrow className="mb-2">admin</Eyebrow>
          <h1 className="text-xl font-semibold text-white mb-1">Sign in to the dashboard</h1>
          <p className="text-sm text-zinc-500 mb-6">
            Full control over every account on this server.
          </p>

          {errorMsg && (
            <div className="mb-5">
              <Notice tone="error">{errorMsg}</Notice>
            </div>
          )}

          <form action={loginAction} className="flex flex-col gap-4">
            <Field label="Email" htmlFor="email">
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Password" htmlFor="password">
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className={INPUT_CLASS}
              />
            </Field>
            <button type="submit" className={buttonClass("primary", "md", "w-full mt-2")}>
              Sign in
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-zinc-600 mt-6">
          Keep this dashboard off the public internet.
        </p>
      </div>
    </main>
  );
}
