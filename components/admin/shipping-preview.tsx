"use client";

import { useState, type FormEvent } from "react";
import { formatPaise, parseShippingCharge, shippingQuote, type ShippingRule } from "@/lib/commerce/shipping";
import { AdminNotice, PageHeader, SectionCard, TextAction, UnavailableState } from "./ui";
import { primaryButton, productInput, secondaryButton } from "./products/styles";

type Draft = { region: string; prefix: string; charge: string; priority: string; enabled: boolean };
const blank: Draft = { region: "", prefix: "", charge: "", priority: "0", enabled: true };

export function ShippingPreview({ rules, examplesHref }: { rules?: readonly ShippingRule[]; examplesHref: string }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [editor, setEditor] = useState<{ id: string; draft: Draft } | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [pincode, setPincode] = useState("");
  const [rulePincode, setRulePincode] = useState("");
  const ruleQuote = rules && rulePincode ? shippingQuote(rules, rulePincode) : null;
  const needle = search.trim().toLowerCase();
  const visible = rules?.filter((rule) =>
    (filter === "all" || rule.enabled === (filter === "enabled")) &&
    (rule.region.toLowerCase().includes(needle) || rule.prefix.includes(needle)))
    .sort((a, b) => b.priority - a.priority || a.region.localeCompare(b.region) || a.id.localeCompare(b.id));

  function open(rule?: ShippingRule) {
    setMessage(null);
    setEditor(rule ? { id: rule.id, draft: { region: rule.region, prefix: rule.prefix, charge: (rule.chargePaise / 100).toFixed(2), priority: String(rule.priority), enabled: rule.enabled } } :
      { id: "preview-draft", draft: blank });
  }

  function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const { draft, id } = editor;
    const chargePaise = parseShippingCharge(draft.charge);
    if (!draft.region.trim() || !/^[1-9]\d{0,5}$/.test(draft.prefix.trim()) || !/^\d{1,4}$/.test(draft.priority.trim()) || chargePaise === null) {
      setMessage({ error: true, text: "Enter a region, a 1–6 digit pincode prefix, a nonnegative charge with up to two decimals, and a priority from 0 to 9999." });
      return;
    }
    const quote = shippingQuote([{ id, region: draft.region.trim(), prefix: draft.prefix.trim(), chargePaise, priority: Number(draft.priority), enabled: draft.enabled }], pincode.trim());
    setMessage({ text: quote.status === "matched" ? `Draft matches this pincode at ${formatPaise(quote.rule.chargePaise)}. No rule has been saved.` :
      quote.status === "unserviceable" ? "Valid draft. This draft alone does not match the test pincode. No rule has been saved." :
      "Valid draft. Enter a six-digit test pincode to preview the charge. No rule has been saved." });
  }

  return (
    <>
      <PageHeader operational title="Shipping rules" description="Configure delivery regions, pincode coverage, charges and rule priority."
        action={<button type="button" className={primaryButton} onClick={() => open()}>Add shipping rule</button>} />
      {rules && <div className="mb-4"><AdminNotice>Synthetic rules for development review. These rates and regions are examples only.</AdminNotice></div>}
      <SectionCard icon="shipping" title="Delivery rules" action={<TextAction href={examplesHref}>{rules ? "Back to shipping" : "View synthetic rule"}</TextAction>}>
        <div className="grid gap-3 border-b border-stone-200 p-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Search regions or prefixes<input disabled={!rules} type="search" className={productInput} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <label className="text-sm font-semibold">Status<select disabled={!rules} className={productInput} value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All rules</option><option value="enabled">Enabled</option><option value="disabled">Disabled</option></select></label>
        </div>
        {!visible?.length ? <UnavailableState icon="shipping" title={rules ? "No matching rules" : "Shipping data unavailable"} description={rules ? "Change filters or add a rule draft." : "Delivery coverage and charges require approved business rules and a secure data connection."} /> :
          <ul className="divide-y divide-stone-200">{visible.map((rule) => <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><strong>{rule.region}</strong><p className="text-sm text-stone-600">{rule.prefix} · {formatPaise(rule.chargePaise)} · Priority {rule.priority} · {rule.enabled ? "Enabled" : "Disabled"}</p></div><button type="button" className={secondaryButton} onClick={() => open(rule)}>Edit rule</button></li>)}</ul>}
      </SectionCard>
      {rules && <SectionCard className="mt-5" icon="shipping" title="Example charge calculator">
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:items-center">
          <label className="text-sm font-semibold">Pincode to test<input inputMode="numeric" maxLength={6} className={productInput} value={rulePincode} onChange={(event) => setRulePincode(event.target.value)} /></label>
          <p role="status" className="text-sm text-stone-700">{ruleQuote?.status === "matched" ? `${ruleQuote.rule.region} · ${formatPaise(ruleQuote.rule.chargePaise)} (example)` :
            ruleQuote?.status === "unserviceable" ? "No enabled example rule matches this pincode." : "Enter a six-digit pincode to test the example rules."}</p>
        </div>
      </SectionCard>}
      {editor && <section className="mt-5 rounded-xl border border-stone-200 bg-white p-4 sm:p-6" aria-labelledby="shipping-editor">
        <h2 id="shipping-editor" className="text-lg font-semibold">{editor.id === "preview-draft" ? "New rule draft" : "Edit rule draft"}</h2>
        <p className="mt-1 text-sm text-stone-600">Higher priority wins. At equal priority, the most specific pincode prefix wins.</p>
        <form onSubmit={validate} className="mt-4 grid gap-4 sm:grid-cols-2">
          {([
            ["region", "Delivery region"], ["prefix", "Pincode prefix"], ["charge", "Charge (₹)"], ["priority", "Priority"],
          ] as const).map(([field, label]) => <label key={field} className="text-sm font-semibold">{label}<input required maxLength={field === "region" ? 100 : 16} className={productInput} value={editor.draft[field]} onChange={(event) => { setMessage(null); setEditor({ ...editor, draft: { ...editor.draft, [field]: event.target.value } }); }} /></label>)}
          <label className="text-sm font-semibold">Test pincode<input inputMode="numeric" maxLength={6} className={productInput} value={pincode} onChange={(event) => { setPincode(event.target.value); setMessage(null); }} /></label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={editor.draft.enabled} onChange={(event) => { setMessage(null); setEditor({ ...editor, draft: { ...editor.draft, enabled: event.target.checked } }); }} /> Enabled</label>
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-2"><button type="button" className={secondaryButton} onClick={() => setEditor(null)}>Cancel</button><button className={secondaryButton}>Validate draft</button><button disabled type="button" className={primaryButton}>Save rule</button></div>
          {message && <div className="sm:col-span-2"><AdminNotice error={message.error}>{message.text}</AdminNotice></div>}
        </form>
      </section>}
    </>
  );
}
