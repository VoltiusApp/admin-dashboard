import { Badge, CAPTION_CLASS } from "@/app/components/ui";
import { formatDate, formatDateTime, relTime } from "@/app/lib/format";

/** GET /v1/admin/users/:id/security: second factors without any secret. */
export interface UserSecurity {
  totp_enabled_at: string | null;
  /** Only set while a lock is active. */
  totp_locked_until: string | null;
  /** Wrong attempts with any second factor since the last success; 0 once a lock starts. */
  second_factor_failed_attempts: number;
  passkeys: { id: string; name: string; created_at: string; last_used_at: string | null }[];
  recovery_codes_left: number;
  recovery_codes_total: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What the user has set up, so an admin can judge a request to clear it. */
export function SecurityDetails({ security }: { security: UserSecurity }) {
  return (
    <dl className="mt-5 pt-5 border-t border-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
      <div>
        <dt className={`${CAPTION_CLASS} mb-1.5`}>Authenticator app</dt>
        <dd className="text-zinc-300">
          {security.totp_enabled_at ? (
            `since ${formatDate(security.totp_enabled_at)}`
          ) : (
            <span className="text-zinc-500">not set up</span>
          )}
        </dd>
      </div>
      <div>
        <dt className={`${CAPTION_CLASS} mb-1.5`}>Passkeys</dt>
        <dd className="text-zinc-300 break-words">
          {security.passkeys.length === 0 ? (
            <span className="text-zinc-500">none</span>
          ) : (
            <ul className="space-y-1">
              {security.passkeys.map((p) => (
                <li key={p.id}>
                  {p.name}
                  <span className="text-xs text-zinc-500 ml-2">
                    {p.last_used_at ? `used ${relTime(p.last_used_at, { ago: true })}` : "never used"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </dd>
      </div>
      <div>
        <dt className={`${CAPTION_CLASS} mb-1.5`}>Recovery codes</dt>
        <dd className="text-zinc-300">
          {security.recovery_codes_total === 0 ? (
            <span className="text-zinc-500">none issued</span>
          ) : (
            <span className={security.recovery_codes_left === 0 ? "text-red-300" : ""}>
              {security.recovery_codes_left} of {security.recovery_codes_total} left
            </span>
          )}
        </dd>
      </div>
      {/* Counts and locks span every second factor, not just the app. */}
      <div>
        <dt className={`${CAPTION_CLASS} mb-1.5`}>Second-factor sign-in</dt>
        <dd className="text-zinc-300 space-y-1">
          {security.totp_locked_until ? (
            <Badge tone="red">locked until {formatDateTime(security.totp_locked_until)}</Badge>
          ) : security.second_factor_failed_attempts > 0 ? (
            <span className="text-amber-300">
              {plural(security.second_factor_failed_attempts, "wrong attempt", "wrong attempts")} since the
              last success or lock
            </span>
          ) : (
            <span className="text-zinc-500">no recent failures</span>
          )}
        </dd>
      </div>
    </dl>
  );
}
