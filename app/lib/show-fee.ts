export function isUnpaidShow(show: {
  fee_model?: string | null;
  fee_base_amount?: number | string | null;
}) {
  const amount = show.fee_base_amount;
  return show.fee_model === "fixed" && amount != null &&
    String(amount).trim() !== "" && Number(amount) === 0;
}
