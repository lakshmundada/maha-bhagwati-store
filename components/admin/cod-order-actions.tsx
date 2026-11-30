"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { manageCodOrder } from "@/app/admin/operation-actions";
import type { CodOperation } from "@/lib/commerce/orders";

export function CodOrderActions({ id, status }: { id: string; status: string | null }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const actions: { operation: CodOperation; label: string; reason?: boolean; attestation?: string }[] =
    status === "PENDING_APPROVAL" ? [
      { operation: "accept", label: "Accept order" },
      { operation: "reject", label: "Reject order", reason: true },
    ] : status === "CONFIRMED" ? [
      { operation: "cancel", label: "Cancel and restore stock", reason: true, attestation: "I verified the order has not been dispatched and stock is available to restore." },
      { operation: "complete", label: "Complete order", attestation: "I verified delivery and confirmed COD cash collection." },
    ] : [];

  if (!actions.length) return null;
  return <div className="space-y-3 pt-2">
    {actions.map(({ operation, label, reason, attestation }) => <form key={operation} className="space-y-2" action={async (form) => {
      setBusy(true);
      setMessage("");
      try {
        const result = await manageCodOrder(id, operation, String(form.get("reason") ?? ""), form.get("attested") === "yes");
        if (result) setMessage(result);
      } catch {
        setMessage("Could not confirm the update. Refresh the queue before retrying.");
      } finally {
        setBusy(false);
      }
    }}>
      <fieldset disabled={busy} className="space-y-2">
        {reason && <label className="block">{label} reason<input name="reason" required maxLength={500} className="ml-2 min-h-11 rounded border px-2" /></label>}
        {attestation && <label className="block"><input type="checkbox" name="attested" value="yes" required className="mr-2" />{attestation}</label>}
        <button className="min-h-11 rounded border border-stone-400 px-3 font-semibold disabled:opacity-50">{label}</button>
      </fieldset>
    </form>)}
    {message && <p role="alert" className="text-red-800">{message}</p>}
  </div>;
}

export function RefreshPendingOrders() {
  const router = useRouter();
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && !document.activeElement?.closest("form")) router.refresh();
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [router]);
  return null;
}
