"use client";

import { RouteError } from "@/app/components/RouteError";

// Catches any admin page or action that throws, so a failed request shows this
// inside the dashboard (sidebar included) instead of Next's bare error screen.
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError error={error} reset={reset} title="That didn't work" backHref="/admin" backLabel="Overview">
      <p>
        The server rejected the request, or the page failed to load. Reload to see the current
        state before trying again.
      </p>
    </RouteError>
  );
}
