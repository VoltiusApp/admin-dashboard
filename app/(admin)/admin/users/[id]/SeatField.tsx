"use client";

import { useState } from "react";
import { CHECKBOX_CLASS, INPUT_CLASS, LABEL_CLASS } from "@/app/components/ui";

// A disabled input is left out of the form data, so "Unlimited" sends only `unlimited_seats`.
export function SeatField({ seatCount, unlimited }: { seatCount: number | null; unlimited: boolean }) {
  const [isUnlimited, setUnlimited] = useState(unlimited);
  return (
    <div>
      <label htmlFor="seat_count" className={LABEL_CLASS}>Seat count</label>
      <input
        id="seat_count"
        name="seat_count"
        type="number"
        min={1}
        defaultValue={seatCount ?? ""}
        placeholder={isUnlimited ? "unlimited" : "—"}
        disabled={isUnlimited}
        className={INPUT_CLASS}
      />
      <div className="flex items-center gap-2 mt-2">
        <input
          type="checkbox"
          name="unlimited_seats"
          id="unlimited_seats"
          value="true"
          checked={isUnlimited}
          onChange={(e) => setUnlimited(e.target.checked)}
          className={CHECKBOX_CLASS}
        />
        <label htmlFor="unlimited_seats" className="text-xs text-zinc-400 select-none">
          Unlimited seats
        </label>
      </div>
    </div>
  );
}
