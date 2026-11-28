import { stockLabels, type StockStatus } from "./inventory-model";

const stockColors: Record<StockStatus, string> = {
  in: "bg-green-50 text-[#15803d]",
  low: "bg-amber-50 text-[#92400e]",
  out: "bg-red-50 text-[#b91c1c]",
};

export function StockBadge({ status }: { status: StockStatus }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${stockColors[status]}`}>{stockLabels[status]}</span>;
}
