// Shapes of voltius-server's read-only team endpoints (routes/admin_teams.rs).

export interface TeamRow {
  id: string;
  name: string;
  /** teams.owner_id: the Owner who pays. A team can have more Owners. */
  billing_owner_id: string;
  billing_owner_email: string;
  /** Stored plan; not maintained on self-hosted servers, so hidden there. */
  seat_plan: string;
  member_count: number;
  pending_invitations: number;
  pending_join_requests: number;
  created_at: string;
}

export interface TeamsResponse {
  teams: TeamRow[];
  total: number;
  page: number;
  limit: number;
}

export interface TeamDetail extends TeamRow {
  members: { user_id: string; email: string; handle: string; roles: string[]; is_billing_owner: boolean; joined_at: string }[];
  invitations: { id: string; email: string; roles: string[]; status: "open" | "expired"; created_at: string; expires_at: string }[];
  join_requests: { id: string; user_id: string; email: string; reason: string | null; created_at: string }[];
}

export interface UserTeam {
  team_id: string;
  name: string;
  roles: string[];
  /** Holds the owner role. */
  is_owner: boolean;
  is_billing_owner: boolean;
  seat_plan: string;
  joined_at: string;
}
