import { isUnpaidShow } from "./show-fee";

export function showBilling(show: {
  fee_model?: string | null;
  fee_base_amount?: number | string | null;
  billing_status?: string | null;
  invoice_sent?: boolean | null;
  invoice_amount?: number | string | null;
}, paid: number) {
  const exempt = isUnpaidShow(show) || show.billing_status === "nicht_relevant";
  const cents = (value: unknown) => Math.round(Number(value ?? 0) * 100);
  const invoice = exempt || show.invoice_sent === true;
  const payment = exempt || (invoice && cents(show.invoice_amount) > 0 && cents(paid) >= cents(show.invoice_amount));
  return { exempt, invoice, payment };
}

export function berlinToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
}
