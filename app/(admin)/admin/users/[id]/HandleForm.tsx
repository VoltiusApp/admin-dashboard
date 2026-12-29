"use client";

import { useActionState } from "react";
import { setHandleAction } from "./actions";
import {
  buttonClass,
  cx,
  INPUT_CLASS,
} from "@/app/components/ui";

export function HandleForm({ userId, handle }: { userId: string; handle: string }) {
  const [state, action, pending] = useActionState(setHandleAction.bind(null, userId), { error: null });
  return (
    <form action={action} className="flex flex-col gap-1.5">
      <div className="flex gap-2 items-center">
        <span className="text-zinc-500 text-sm">@</span>
        <input
          key={handle}
          name="handle"
          aria-label="New handle"
          defaultValue={handle}
          className={cx(INPUT_CLASS, "font-mono max-w-xs")}
        />
        <button
          type="submit"
          disabled={pending}
          className={buttonClass("secondary", "md")}
        >
          Set handle
        </button>
      </div>
      {state.error && <p className="text-xs text-red-300">{state.error}</p>}
      <p className="text-xs text-zinc-600">The old handle is retired for good and can&apos;t be reused.</p>
    </form>
  );
}
