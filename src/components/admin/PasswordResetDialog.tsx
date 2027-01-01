import { useEffect, useState } from "react";
import { Copy, Link2, Loader2, Mail } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { createPasswordResetLink, sendPasswordReset } from "@/lib/admin-ambassadors";

interface Props {
  ambassador: { id: string; full_name: string | null; email: string | null } | null;
  onClose: () => void;
}

const PasswordResetDialog = ({ ambassador, onClose }: Props) => {
  const [busy, setBusy] = useState<"email" | "link" | null>(null);
  const [link, setLink] = useState("");

  const id = ambassador?.id;
  useEffect(() => { setLink(""); }, [id]);

  const run = async (kind: "email" | "link", action: () => Promise<void>) => {
    setBusy(kind);
    try { await action(); }
    catch (e) { toast({ title: "Password reset failed", description: (e as Error).message, variant: "destructive" }); }
    finally { setBusy(null); }
  };
  const sendEmail = () => run("email", async () => {
    const { email } = await sendPasswordReset(id!);
    setLink("");
    toast({ title: "Reset email requested", description: `On its way to ${email}.` });
  });
  const createLink = () => run("link", async () => { setLink((await createPasswordResetLink(id!)).link); });
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast({ title: "Reset link copied" }); }
    catch { toast({ title: "Copy failed", description: "Select the link and copy it by hand.", variant: "destructive" }); }
  };
  const btn = "w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold disabled:opacity-60";

  return (
    <Dialog open={ambassador !== null} onOpenChange={(open) => { if (!open && !busy) { setLink(""); onClose(); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[hsl(var(--dash-fg))]">Reset password</DialogTitle>
          <DialogDescription>{ambassador?.full_name || "Ambassador"} · {ambassador?.email || "no email"}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2 min-w-0">
          <button onClick={sendEmail} disabled={busy !== null} className={`${btn} bg-[hsl(var(--dash-accent))] text-black`}>{busy === "email" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />} Send reset email</button>
          <button onClick={createLink} disabled={busy !== null} className={`${btn} border border-[hsl(var(--dash-border))] text-[hsl(var(--dash-fg))]`}>{busy === "link" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />} Create a reset link</button>
          {link && (
            <div className="flex items-center gap-2">
              <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Reset link" className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-[hsl(var(--dash-border))] text-xs text-[hsl(var(--dash-fg))]" />
              <button onClick={copy} aria-label="Copy reset link" className="h-9 px-3 rounded-lg border border-[hsl(var(--dash-border))] text-[hsl(var(--dash-fg))]"><Copy className="w-3.5 h-3.5" /></button>
            </div>
          )}
          <p className="text-[11px] text-[hsl(var(--dash-muted-fg))]">Anyone with the link can take over this account. Check who is asking before you share it, especially if they write from another address. It works once and expires; a new link or email cancels the previous one.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PasswordResetDialog;
