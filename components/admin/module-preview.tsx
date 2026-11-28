import { previewHref } from "./navigation";
import { PageHeader, SectionCard, TextAction, UnavailableState } from "./ui";

export function ModulePreview({ item }: { item: { id: "settings" | "account" } }) {
  if (item.id === "account") {
    return (
      <>
        <PageHeader operational title="Account" description="Administrator sign-in and session information." action={<TextAction href={previewHref("login")}>Preview sign-in</TextAction>} />
        <SectionCard title="Administrator session" icon="account">
          <UnavailableState title="Authentication is disconnected" description="Identity and sign-out become available after administrator access is configured." icon="account" />
        </SectionCard>
      </>
    );
  }
  return (
    <>
      <PageHeader operational title="Settings" description="Store information and business configuration." />
      <SectionCard title="Store information" icon="settings">
        <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 p-4 text-sm sm:p-5">
          <dt className="font-semibold">Store name</dt><dd>Maha Bhagwati</dd>
          <dt className="font-semibold">Display currency</dt><dd>Indian rupee (INR)</dd>
          <dt className="font-semibold">Delivery configuration</dt><dd><TextAction href={previewHref("shipping")}>Shipping rules</TextAction></dd>
        </dl>
      </SectionCard>
    </>
  );
}
