"use client";

import { useRef, useState, type FormEvent } from "react";
import { ShowLocationEditor } from "./shows/[id]/LocationCombobox";
import ProgramEditor from "./shows/[id]/ProgramEditor";

export type HistoricalVenue = { id: string; name?: string | null; city?: string | null; postal_code?: string | null };
export type HistoricalResult = { id?: string; error?: string };

const fieldClass = "h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm font-bold text-zinc-900";

export default function HistoricalShowModal({
  venues, lastDate, createAction, onCancel, onSaved,
}: {
  venues: HistoricalVenue[];
  lastDate: string;
  createAction: (data: FormData) => Promise<HistoricalResult>;
  onCancel: () => void;
  onSaved: (id: string, continueEntry: boolean) => void;
}) {
  const requestId = useRef<string | null>(null);
  const inFlight = useRef(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [program, setProgram] = useState("");
  const [castMode, setCastMode] = useState("solo");
  const [castExtra, setCastExtra] = useState("");
  const [eventType, setEventType] = useState("guest");
  const [ticketing, setTicketing] = useState("");
  const [historyOnly, setHistoryOnly] = useState(true);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError("");
    setNotice("");
    const fd = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const continueEntry = submitter?.value === "next";
    requestId.current ??= crypto.randomUUID();
    fd.set("request_id", requestId.current);
    try {
      const result = await createAction(fd);
      if (!result.id) {
        setError(result.error || "Die Show konnte nicht angelegt werden.");
        return;
      }
      requestId.current = null;
      if (continueEntry) {
        setProgram(String(fd.get("program") ?? ""));
        setVersion(prev => prev + 1);
        setNotice("✓ Show gespeichert. Du kannst direkt den nächsten Termin erfassen.");
      }
      onSaved(result.id, continueEntry);
    } catch (e) {
      console.error("Historische Show speichern:", e);
      setError("Speicherung nicht bestätigt. Bitte erneut versuchen; dieselbe Anfrage wird nicht doppelt angelegt.");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-labelledby="historical-title" className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[1.7rem] bg-[#fffdf8] shadow-2xl ring-1 ring-black/5">
        <header className="shrink-0 flex items-start justify-between gap-3 border-b border-zinc-100 p-5 sm:p-6">
          <div>
            <h2 id="historical-title" className="text-2xl font-black tracking-tight text-zinc-950">Show nachtragen</h2>
            <p className="mt-1 text-sm font-semibold text-zinc-500">Vergangene Termine schnell in die bestehende Show-Liste aufnehmen.</p>
          </div>
          <button type="button" onClick={onCancel} disabled={saving} aria-label="Schließen" className="h-9 w-9 shrink-0 rounded-full bg-zinc-100 text-xl font-black text-zinc-600 disabled:opacity-50">×</button>
        </header>
        <form key={version} onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700">{notice}</p>}
            {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
            <fieldset disabled={saving} className="min-w-0 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                  Showdatum
                  <input name="show_date" type="date" max={lastDate} required className={fieldClass} />
                </label>
                <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                  Programm / Format
                  <ProgramEditor defaultValue={program} />
                </label>
              </div>

              <div className="rounded-xl bg-white p-3 ring-1 ring-black/5">
                <p className="mb-2 text-xs font-black text-zinc-500">Spielort</p>
                <ShowLocationEditor venues={venues} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                  Besetzung
                  <select name="cast_mode" value={castMode} onChange={e => setCastMode(e.target.value)} className={fieldClass}>
                    <option value="solo">Sonja solo</option>
                    <option value="group">Sonja mit weiteren Mitwirkenden</option>
                  </select>
                </label>
                {castMode === "group" && (
                  <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                    Mitwirkende (vollständige Namen, durch Komma getrennt)
                    <input name="cast_extra" value={castExtra} onChange={e => setCastExtra(e.target.value)} required placeholder="z. B. Markus Schell, Esther …" className={fieldClass} />
                  </label>
                )}
                <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                  Veranstaltungsart
                  <select name="event_type" value={eventType} onChange={e => setEventType(e.target.value)} className={fieldClass}>
                    <option value="guest">Fremdveranstaltung</option>
                    <option value="self">Eigenveranstaltung</option>
                  </select>
                </label>
                {eventType === "self" && (
                  <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                    Ticketabrechnung
                    <select name="self_organized_ticketing" value={ticketing} onChange={e => setTicketing(e.target.value)} className={fieldClass}>
                      <option value="">Nicht bekannt</option>
                      <option value="own">Eigener Ticketverkauf</option>
                      <option value="venue">Über die Spielstätte</option>
                    </select>
                  </label>
                )}
                <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                  Verkaufte Tickets (optional)
                  <input name="tickets_sold" type="number" min="0" step="1" placeholder="Nicht bekannt" className={fieldClass} />
                </label>
                <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                  {eventType === "self" ? "Tatsächliche Ticketabrechnung / Auszahlung € (optional)" : "Tatsächliches Honorar € (optional)"}
                  <input name="revenue" type="number" min="0" step="0.01" placeholder="Nicht bekannt" className={fieldClass} />
                </label>
                <label className="grid gap-1.5 text-xs font-black text-zinc-500">
                  Gesamte direkte Kosten € (optional)
                  <input name="costs" type="number" min="0" step="0.01" placeholder="Nicht bekannt" className={fieldClass} />
                </label>
              </div>

              <label className="flex items-start gap-3 rounded-xl bg-[#f7f3eb] p-3 text-sm font-semibold text-zinc-800">
                <input type="checkbox" name="historical_only" checked={historyOnly} onChange={e => setHistoryOnly(e.target.checked)} className="mt-1 h-4 w-4 rounded accent-zinc-900" />
                <span>Als historisch abgeschlossen erfassen
                  <span className="block mt-1 text-xs text-zinc-500">Keine offenen Nachbereitungsaufgaben. Unbekannte Beträge und Zahlungen bleiben unbekannt. Die Show wird nicht auf der Website veröffentlicht.</span>
                </span>
              </label>
            </fieldset>
          </div>
          <footer className="shrink-0 flex flex-wrap justify-end gap-2 border-t border-zinc-100 bg-white p-4 sm:px-6">
            <button type="button" onClick={onCancel} disabled={saving} className="rounded-full px-4 py-2.5 text-sm font-bold text-zinc-500 hover:bg-zinc-100">Abbrechen</button>
            <button type="submit" value="open" disabled={saving} className="rounded-full bg-zinc-950 px-4 py-2.5 text-sm font-black text-white disabled:opacity-50">Speichern &amp; Akte öffnen</button>
            <button type="submit" value="next" disabled={saving} className="rounded-full bg-[#d9ff00] px-4 py-2.5 text-sm font-black text-zinc-950 disabled:opacity-50">{saving ? "Speichert …" : "Speichern & nächsten Termin erfassen"}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}
