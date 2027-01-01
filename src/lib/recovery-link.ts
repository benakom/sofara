// Read at app start: the Supabase client clears the URL fragment once it has consumed it, sometimes
// before the lazily loaded reset page renders.
export type RecoveryLink = { kind: "session" } | { kind: "token"; tokenHash: string } | { kind: "none" };

export function parseRecoveryLink(hash: string): RecoveryLink {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const tokenHash = params.get("token_hash");
  if (tokenHash) return { kind: "token", tokenHash };
  if (params.get("type") === "recovery" && params.get("access_token")) return { kind: "session" };
  return { kind: "none" };
}

export const initialRecoveryLink: RecoveryLink =
  typeof window === "undefined" ? { kind: "none" } : parseRecoveryLink(window.location.hash);
