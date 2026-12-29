"use client";

import { RouteError } from "@/app/components/RouteError";

export default function UserPageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteError error={error} reset={reset} title="Not saved" backHref="/admin/users" backLabel="Users">
      <p>
        The server rejected the last change, or the page failed to load. Nothing from that
        change was applied. Reload to see the user as it is now.
      </p>
    </RouteError>
  );
}
