"use client";

import { useState } from "react";

type Show = {
  self_organized_ticketing?: string | null;
  settlement_total_amount?: number | string | null;
  settlement_confirmed?: boolean | null;
};

type Category = { price?: number | string | null; sold_count?: number | string | null };

const money = (value: number) => new Intl.NumberFormat("de-DE", {
  style: "currency", currency: "EUR",
}).format(value);

function validNumber(value: unknown): boolean {
  return value != null && String(value).trim() !== "" &&
    Number.isFinite(Number(value)) && Number(value) >= 0;
}

export default function SelfOrganizedSettlementEditor({
  show, categories,
}: { show: Show; categories: Category[] }) {
  const [amount, setAmount] = useState(String(show.settlement_total_amount ?? ""));
  const [confirm, setConfirm] = useState(false);
  const own = show.self_organized_ticketing === "own";
  const venue = show.self_organized_ticketing === "venue";
  const valid = validNumber(amount);
  const alreadyConfirmed = show.settlement_confirmed === true && valid &&
    show.settlement_total_amount != null &&
    Math.round(Number(amount) * 100) === Math.round(Number(show.settlement_total_amount) * 100);
  const suggested = own && categories.length > 0 &&
    categories.every((row) => validNumber(row.price) && validNumber(row.sold_count))
    ? Math.round(categories.reduce((sum, row) => sum + Number(row.price) * Number(row.sold_count), 0) * 100) / 100
    : null;

  if (!own && !venue) {
    return <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
      Bitte zuerst unter Vertragspartner &amp; Kontakt die Ticketabrechnung auswählen und speichern.
    </p>;
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name="settlement_method" value="manual" />
      <input type="hidden" name="settlement_share_amount" value="" />
      <input type="hidden" name="settlement_confirmed" value={confirm && valid ? "1" : "0"} />
      <p className="text-sm font-semibold text-zinc-600">
        {own
          ? "Eigener Ticketverkauf. Erfasse die Ticketeinnahmen nach gegebenenfalls direkt einbehaltenen Gebühren. Separat gezahlte Gebühren gehören in die Kosten."
          : "Erfasse den Abrechnungsbetrag, den die Spielstätte an Sonja auszahlt, nach bereits einbehaltenen Beträgen. Diese Abzüge nicht erneut als Kosten erfassen."}
      </p>
      <label className="grid gap-1.5 text-xs font-black text-zinc-500">
        {own ? "Tatsächliche Ticketeinnahmen (€)" : "Auszahlungsbetrag laut Spielstättenabrechnung (€)"}
        <input
          name="settlement_total_amount"
          type="number" min="0" step="0.01"
          value={amount}
          onChange={event => { setAmount(event.target.value); setConfirm(false); }}
          className="h-11 max-w-sm rounded-xl border border-zinc-300 bg-white px-3 text-sm font-bold text-zinc-900"
          placeholder="0,00"
        />
      </label>
      {suggested !== null && (
        <button type="button" onClick={() => { setAmount(String(suggested)); setConfirm(false); }}
          className="rounded-xl bg-[#fbf7ef] px-3 py-2 text-xs font-black text-zinc-700 ring-1 ring-black/5">
          {money(suggested)} aus gespeicherten Ticketkategorien übernehmen (vor Abzügen)
        </button>
      )}
      <label className="flex items-start gap-2 text-sm font-semibold text-zinc-700">
        <input type="checkbox" name="confirm_actual_settlement" value="1"
          checked={confirm} disabled={!valid}
          onChange={event => setConfirm(event.target.checked)}
          className="mt-1 h-4 w-4 rounded accent-[#2867d8]" />
        <span>Tatsächliche Abrechnung verbindlich übernehmen und speichern</span>
      </label>
      {alreadyConfirmed && !confirm
        ? <p className="text-xs font-bold text-emerald-700">✓ Abrechnung bereits bestätigt: {money(Number(amount))}</p>
        : <p className="text-xs font-semibold text-zinc-500">Erst nach Bestätigung und Speichern wird der Betrag in die Wirtschaftlichkeit übernommen.</p>}
    </div>
  );
}
