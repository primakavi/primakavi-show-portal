export function additionalShowRevenue<T extends { label?: unknown; amount?: unknown }>(
  items: T[], settlement: number,
): T[] {
  if (settlement <= 0) return items;
  const settlementCents = Math.round(settlement * 100);
  const legacyFeeLabels = new Set(["gage", "festgage", "mindestgage", "honorar", "künstlerumsatz", "abrechnung"]);
  return items.filter((item) => {
    const label = String(item?.label ?? "").trim().toLowerCase();
    const amount = Number(String(item?.amount ?? "").replace(",", "."));
    return !legacyFeeLabels.has(label) || Math.round(amount * 100) !== settlementCents;
  });
}
