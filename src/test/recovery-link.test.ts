import { describe, expect, it } from "vitest";
import { parseRecoveryLink } from "@/lib/recovery-link";

describe("parseRecoveryLink", () => {
  it("reads the link created by the super admin", () => {
    expect(parseRecoveryLink("#token_hash=abc123")).toEqual({ kind: "token", tokenHash: "abc123" });
  });
  it("reads the link from the reset email", () => {
    expect(parseRecoveryLink("#access_token=x&refresh_token=y&type=recovery")).toEqual({ kind: "session" });
  });
  it("rejects expired, unrelated and empty links", () => {
    expect(parseRecoveryLink("#error=access_denied&error_code=otp_expired")).toEqual({ kind: "none" });
    expect(parseRecoveryLink("#access_token=x&type=signup")).toEqual({ kind: "none" });
    expect(parseRecoveryLink("")).toEqual({ kind: "none" });
  });
});
