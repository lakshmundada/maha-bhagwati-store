"use client";

import { useState, type FormEvent } from "react";
import type { ShippingRuleRow } from "@/types/database";
import { AdminNotice, PageHeader, SectionCard } from "./ui";
import { primaryButton, productInput, secondaryButton } from "./products/styles";

export function ShippingRules({ rules, saveAction }: {
  rules: readonly ShippingRuleRow[];
  saveAction: (id: string | null, form: FormData) => Promise<string | null>;
}) {
  const [id, setId] = useState<string | null>();
  const [message, setMessage] = useState<{ text: string; error: boolean }>();
  const [pending, setPending] = useState(false);
  const rule = rules.find((row) => row.id === id);
  function open(next: string | null | undefined) { setId(next); setMessage(undefined); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (id === undefined || pending) return;
    const values = new FormData(event.currentTarget);
    setPending(true);
    try {
      const error = await saveAction(id, values);
      setMessage(error ? { text: error, error: true } : { text: "Shipping rule saved.", error: false });
      if (!error) setId(undefined);
    } catch { setMessage({ text: "Shipping rule could not be saved.", error: true }); }
    finally { setPending(false); }
  }
  return <>
    <PageHeader operational title="Shipping rules" description="Manage approved zone rates and COD availability." action={<button type="button" disabled={pending} className={primaryButton} onClick={() => open(null)}>Add rule</button>} />
    <SectionCard icon="shipping" title="Rates">
      {rules.length ? <ul className="divide-y divide-stone-200">{rules.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
        <div><p className="font-semibold">{row.zone_name}</p><p className="text-sm text-stone-600">₹{row.flat_rate} · Free from ₹{row.free_shipping_above} · {row.enabled ? "Enabled" : "Disabled"} · {row.cod_enabled === true ? "COD enabled" : "COD unavailable"}</p></div>
        <button disabled={pending} type="button" className={secondaryButton} onClick={() => open(row.id)}>Edit rule</button>
      </li>)}</ul> : <p className="p-4">No shipping rules.</p>}
    </SectionCard>
    {id !== undefined && <SectionCard icon="shipping" title={rule ? "Edit shipping rule" : "New shipping rule"} className="mt-4">
      <form key={id ?? "new"} method="post" onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Zone name<input required name="zone_name" maxLength={100} className={productInput} defaultValue={rule?.zone_name} /></label>
        <label className="text-sm font-semibold">Flat rate (₹)<input required name="flat_rate" inputMode="decimal" maxLength={12} className={productInput} defaultValue={rule?.flat_rate} /></label>
        <label className="text-sm font-semibold">Free shipping from (₹)<input required name="free_shipping_above" inputMode="decimal" maxLength={12} className={productInput} defaultValue={rule?.free_shipping_above} /></label>
        <div className="flex flex-wrap gap-3 text-sm"><label><input type="checkbox" name="enabled" defaultChecked={rule?.enabled ?? true} /> Enabled</label><label><input type="checkbox" name="cod_enabled" defaultChecked={rule?.cod_enabled === true} /> COD enabled</label></div>
        <div className="flex gap-2 sm:col-span-2"><button type="button" disabled={pending} className={secondaryButton} onClick={() => open(undefined)}>Cancel</button><button disabled={pending} className={primaryButton}>{pending ? "Saving…" : "Save rule"}</button></div>
      </form>
    </SectionCard>}
    {message && <div className="mt-4"><AdminNotice error={message.error}>{message.text}</AdminNotice></div>}
  </>;
}
