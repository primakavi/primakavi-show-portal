import { supabaseAdmin } from "./supabaseAdmin";

export async function loadShowPaymentTotals(ids: string[]) {
  const totals = new Map<string, number>();
  const size = 100;
  for (let start = 0; start < ids.length; start += size) {
    for (let offset = 0; ; offset += size) {
      const { data, error } = await supabaseAdmin.schema("booking").from("show_payments")
        .select("id,show_id,amount").in("show_id", ids.slice(start, start + size))
        .order("id").range(offset, offset + size - 1);
      if (error) throw new Error(error.message);
      for (const payment of data) {
        totals.set(payment.show_id, (totals.get(payment.show_id) ?? 0) + Number(payment.amount ?? 0));
      }
      if (data.length < size) break;
    }
  }
  return totals;
}
