export function additionalShowRevenue<T extends { label?: unknown; amount?: unknown }>(
  items: T[], settlement: number, selfOrganized = false,
): T[] {
  if (settlement <= 0) return items;
  const settlementCents = Math.round(settlement * 100);
  const legacyFeeLabels = new Set(["gage", "festgage", "mindestgage", "honorar", "künstlerumsatz", "abrechnung"]);
  // Only deduplicate exact main-revenue labels with the exact same amount.
  if (selfOrganized) {
    for (const label of ["ticketeinnahmen", "ticketverkauf", "ticketerlöse", "auszahlung spielstätte", "auszahlung der spielstätte"]) {
      legacyFeeLabels.add(label);
    }
  }
  return items.filter((item) => {
    const label = String(item?.label ?? "").trim().toLowerCase();
    const raw = String(item?.amount ?? "").trim();
    const amount = Number(raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw);
    return !legacyFeeLabels.has(label) || Math.round(amount * 100) !== settlementCents;
  });
}
