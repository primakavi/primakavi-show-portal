import { isUnpaidShow } from "./show-fee";

type BillingShow = {
  fee_model?: string | null;
  fee_base_amount?: number | string | null;
  billing_status?: string | null;
  invoice_sent?: boolean | null;
  invoice_amount?: number | string | null;
  is_self_organized?: boolean | null;
  self_organized_ticketing?: string | null;
  settlement_confirmed?: boolean | null;
  settlement_total_amount?: number | string | null;
};

const cents = (value: unknown) => Math.round(Number(value ?? 0) * 100);

export function showBilling(show: BillingShow, paid: number) {
  if (show.is_self_organized === true) {
    const modeReady = show.self_organized_ticketing === "own" || show.self_organized_ticketing === "venue";
    const raw = show.settlement_total_amount;
    const settlementReady = modeReady && show.settlement_confirmed === true &&
      raw != null && String(raw).trim() !== "" && Number.isFinite(Number(raw)) && Number(raw) >= 0;
    const targetAmount = settlementReady ? cents(raw) / 100 : null;
    const payment = targetAmount !== null && cents(paid) >= cents(targetAmount);
    return { exempt: false, invoiceRequired: false, invoice: true, payment, settlementReady, targetAmount };
  }

  const exempt = isUnpaidShow(show) || show.billing_status === "nicht_relevant";
  const invoice = exempt || show.invoice_sent === true;
  const payment = exempt || (invoice && cents(show.invoice_amount) > 0 && cents(paid) >= cents(show.invoice_amount));
  return {
    exempt,
    invoiceRequired: !exempt,
    invoice,
    payment,
    settlementReady: show.settlement_confirmed === true && show.settlement_total_amount != null,
    targetAmount: show.invoice_amount == null ? null : Number(show.invoice_amount),
  };
}

export function berlinToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
}
