"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, type ReactNode } from "react";
import { buttonClass, Notice, Page } from "./ui";

/**
 * Body of an error.tsx boundary: what went wrong, a Reload that refetches the
 * route before retrying, and a way back.
 */
export function RouteError({
  error,
  reset,
  title,
  children,
  backHref,
  backLabel,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  title: string;
  children: ReactNode;
  backHref: string;
  backLabel: string;
}) {
  const router = useRouter();
  return (
    <Page width="max-w-xl">
      <Notice
        tone="error"
        title={title}
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                startTransition(() => {
                  router.refresh();
                  reset();
                })
              }
              className={buttonClass("secondary", "sm")}
            >
              Reload
            </button>
            <Link href={backHref} className={buttonClass("ghost", "sm")}>
              ← {backLabel}
            </Link>
          </>
        }
      >
        {children}
        {error.digest && <p className="text-xs font-mono opacity-70 mt-1">digest {error.digest}</p>}
      </Notice>
    </Page>
  );
}
