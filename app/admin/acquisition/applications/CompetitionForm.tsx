"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { saveCompetition } from "./actions";
import { competitionStatuses, type Competition } from "./competition";

type Contact = { id: string; name: string; city: string | null };
type CompetitionFile = { id: string; file_name: string; file_size: number; signed_url: string | null };

const fieldClass = "mt-2 block min-h-12 w-full rounded-xl bg-[#fbf7ef] px-4 py-3 text-sm font-semibold normal-case tracking-normal text-zinc-950 outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-black/20";

export default function CompetitionForm({
  competition,
  organizers,
  venues,
  formUrl,
  createdVenue,
  createdOrganizer,
  files = [],
}: {
  competition?: Competition;
  organizers: Contact[];
  venues: Contact[];
  formUrl: string;
  createdVenue?: string;
  createdOrganizer?: string;
  files?: CompetitionFile[];
}) {
  const [message, action, pending] = useActionState(saveCompetition, "");
  const formRef = useRef<HTMLFormElement>(null);
  const draftKey = `competition-contact-draft:${formUrl}`;
  const [venueId, setVenueId] = useState(createdVenue ?? competition?.venue_id ?? "");
  const [organizerId, setOrganizerId] = useState(createdOrganizer ?? competition?.organizer_id ?? "");

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;

    try {
      const raw = sessionStorage.getItem(draftKey);
      if (!raw) return;
      sessionStorage.removeItem(draftKey);
      const draft = new URLSearchParams(raw);
      for (const [name, value] of draft) {
        const field = form.elements.namedItem(name);
        if (field instanceof HTMLInputElement && field.type !== "hidden" ||
            field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) {
          field.value = value;
        }
      }
      if (!createdVenue) setVenueId(draft.get("venue_id") ?? "");
      if (!createdOrganizer) setOrganizerId(draft.get("organizer_id") ?? "");
    } catch {
      // The form still works when browser storage is unavailable.
    }
  }, [draftKey, createdOrganizer, createdVenue]);

  function rememberDraft() {
    if (!formRef.current) return;
    const draft = new URLSearchParams();
    for (const [name, value] of new FormData(formRef.current)) {
      if (typeof value === "string") draft.set(name, value);
    }
    try {
      sessionStorage.setItem(draftKey, draft.toString());
    } catch {
      // Contact creation remains available without browser storage.
    }
  }

  const creationQuery = { returnTo: "competition", competitionQuery: formUrl.split("?")[1] };
  const cardClass = "min-w-0 rounded-[1.7rem] bg-white p-5 shadow-sm ring-1 ring-black/5 sm:p-6";
  return (
    <form ref={formRef} action={action} className="space-y-5 text-sm">
      {competition && <input type="hidden" name="id" value={competition.id} />}
      <section className={cardClass}>
        <h2 className="mb-4 text-xl font-bold">Wettbewerb</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Wettbewerb
            <input className={fieldClass} name="name" required maxLength={200} defaultValue={competition?.name} />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Ausgabe
            <input className={fieldClass} name="edition" required maxLength={40} placeholder="2027" defaultValue={competition?.edition} />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Status
            <select className={fieldClass} name="status" defaultValue={competition?.status ?? "offen"}>
              {Object.entries(competitionStatuses).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Programm
            <input className={fieldClass} name="program" defaultValue={competition?.program ?? ""} />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600 sm:col-span-2">
            Preisgelder
            <input className={fieldClass} name="prize_money" placeholder="z. B. 1. Preis 2.000 €, Publikumspreis 500 €" defaultValue={competition?.prize_money ?? ""} />
          </label>
        </div>
      </section>
      <section className={cardClass}>
        <h2 className="mb-1 text-xl font-bold">Bewerbungsunterlagen</h2>
        <p className="mb-4 text-sm text-zinc-600">Ausschreibung, Bewerbungsformular oder wichtige PDF-Dateien direkt bei diesem Wettbewerb ablegen.</p>
        <input className="block w-full rounded-xl bg-[#fbf7ef] px-4 py-3 text-sm font-semibold file:mr-3 file:rounded-full file:border-0 file:bg-zinc-950 file:px-4 file:py-2 file:font-bold file:text-white" type="file" name="application_file" accept=".pdf,.doc,.docx,.odt,.jpg,.jpeg,.png" />
        <p className="mt-2 text-xs text-zinc-500">Eine Datei pro Speichervorgang, maximal 10 MB.</p>
        {files.length > 0 && (
          <ul className="mt-4 divide-y divide-black/5 rounded-xl border border-black/5">
            {files.map((file) => (
              <li key={file.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 truncate font-semibold">📄 {file.file_name}</span>
                {file.signed_url && <a className="shrink-0 font-bold underline" href={file.signed_url} target="_blank" rel="noopener noreferrer">Öffnen ↗</a>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className={cardClass}>
        <h2 className="mb-4 text-xl font-bold">Veranstalter und Spielstätte</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <ContactPicker label="Veranstalter" name="organizer_id" contacts={organizers}
            value={organizerId} onChange={setOrganizerId} onCreate={rememberDraft}
            createHref={{ pathname: "/admin/organizers/new", query: creationQuery }} />
          <ContactPicker label="Spielstätte" name="venue_id" contacts={venues}
            value={venueId} onChange={setVenueId} onCreate={rememberDraft}
            createHref={{ pathname: "/admin/locations/new", query: creationQuery }} />
        </div>
      </section>
      <section className={cardClass}>
        <h2 className="mb-4 text-xl font-bold">Bewerbung und Wiedervorlage</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Bewerbungsfrist
            <input className={fieldClass} type="date" name="deadline" defaultValue={competition?.deadline ?? ""} />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Wiedervorlage
            <input className={fieldClass} type="date" name="follow_up_at" defaultValue={competition?.follow_up_at ?? ""} />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Nächster Schritt
            <input className={fieldClass} name="next_step" defaultValue={competition?.next_step ?? ""} placeholder="Ausschreibung anfragen" />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Bewerbung eingereicht am
            <input className={fieldClass} type="date" name="submitted_at" defaultValue={competition?.submitted_at?.slice(0, 10) ?? ""} />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Rückmeldung am
            <input className={fieldClass} type="date" name="response_at" defaultValue={competition?.response_at?.slice(0, 10) ?? ""} />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600">
            Ausschreibungslink
            <input className={fieldClass} type="url" name="announcement_url" defaultValue={competition?.announcement_url ?? ""} />
          </label>
          <label className="block text-xs font-black uppercase tracking-[0.12em] text-zinc-600 sm:col-span-2">
            Mögliche Auftrittstage
            <textarea className={fieldClass} name="possible_dates" rows={2} defaultValue={competition?.possible_dates ?? ""} />
          </label>
        </div>
      </section>
      <section className={cardClass}>
        <label className="block text-xl font-bold">
          Notizen
          <textarea className={fieldClass} name="notes" rows={4} defaultValue={competition?.notes ?? ""} />
        </label>
      </section>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <p role="status">{message}</p>
        <button type="submit" disabled={pending} className="rounded-full bg-lime-300 px-7 py-3.5 font-black text-zinc-950 shadow-xl shadow-black/10 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0">
          {pending ? "Speichert …" : "Speichern"}
        </button>
      </div>
    </form>
  );
}

function ContactPicker({
  label, name, contacts, value, onChange, onCreate, createHref,
}: {
  label: string;
  name: string;
  contacts: Contact[];
  value: string;
  onChange: (id: string) => void;
  onCreate: () => void;
  createHref: { pathname: string; query: { returnTo: string; competitionQuery: string } };
}) {
  const [search, setSearch] = useState("");
  const selected = contacts.find((contact) => contact.id === value);
  const query = search.trim().toLocaleLowerCase("de");
  const matches = contacts.filter((contact) =>
    `${contact.name} ${contact.city ?? ""}`.toLocaleLowerCase("de").includes(query)
  );

  return (
    <fieldset className="min-w-0">
      <legend className="text-xs font-black uppercase tracking-[0.12em] text-zinc-600">{label}</legend>
      <input type="hidden" name={name} value={value} />
      <div className="mt-2 flex justify-end">
        <Link href={createHref} onNavigate={onCreate}
          className="rounded-full border border-black/10 px-3 py-2 text-xs font-bold hover:bg-[#fbf7ef]">
          + {label} anlegen
        </Link>
      </div>
      {selected ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fbf7ef] px-4 py-3">
          <span><strong>{selected.name}</strong>{selected.city && ` · ${selected.city}`}</span>
          <button type="button" className="text-xs font-bold underline" onClick={() => { onChange(""); setSearch(""); }}>
            Auswahl entfernen
          </button>
        </div>
      ) : (
        <>
          <input type="search" className={fieldClass} value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={`${label} suchen`} placeholder="Name oder Ort …" />
          {query && (
            <ul className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-black/10">
              {matches.map((contact) => (
                <li key={contact.id} className="border-b border-black/5 last:border-0">
                  <button type="button" className="w-full px-4 py-2 text-left hover:bg-[#fbf7ef]"
                    onClick={() => onChange(contact.id)}>
                    <strong>{contact.name}</strong>{contact.city && ` · ${contact.city}`}
                  </button>
                </li>
              ))}
              {!matches.length && <li className="px-4 py-2 text-zinc-600">Keine Treffer.</li>}
            </ul>
          )}
        </>
      )}
    </fieldset>
  );
}
