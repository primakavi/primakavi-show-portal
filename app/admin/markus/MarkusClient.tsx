"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDate } from "@/app/lib/show-workflow";
import BookingCalendar from "@/components/BookingCalendar";

type FilterKey = "alle" | "kommend" | "vergangen" | "abgesagt";

type Todo = {
  id: string;
  text: string;
  done: boolean;
};

type PersonalData = {
  notes: Record<string, string>;
  todos: Record<string, Todo[]>;
};

type PersonalEntry = { show_id: string; entry_id: string; content: string; done: boolean };
type PersonalChange =
  | { kind: "save" | "import"; entries: PersonalEntry[] }
  | { kind: "rename"; showId: string; entryId: string; content: string }
  | { kind: "toggle" | "delete"; showId: string; entryId: string; done?: boolean };

function groupEntries(entries: PersonalEntry[]): PersonalData {
  const personal: PersonalData = { notes: {}, todos: {} };
  for (const entry of entries) {
    if (entry.entry_id === "note") personal.notes[entry.show_id] = entry.content;
    else (personal.todos[entry.show_id] ??= []).push({
      id: entry.entry_id, text: entry.content, done: entry.done,
    });
  }
  return personal;
}

const showColumns = "md:grid-cols-[125px_minmax(220px,1.35fr)_minmax(210px,1fr)_145px_100px]";

const STORAGE_KEY = "primakavi_markus_personal_v1";

export default function MarkusClient({
  shows,
  absences,
  personalAccountId,
  personalEntries,
  personalAvailable,
  savePersonalAction,
  createAbsenceAction,
  deleteAbsenceAction,
}: {
  shows: any[];
  absences: any[];
  personalAccountId: string;
  personalEntries: PersonalEntry[];
  personalAvailable: boolean;
  savePersonalAction: (change: PersonalChange) => Promise<boolean | PersonalEntry[]>;
  createAbsenceAction: (formData: FormData) => void | Promise<void>;
  deleteAbsenceAction: (formData: FormData) => void | Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("kommend");
  const [selectedId, setSelectedId] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = shows.find(show => String(show.id) === selectedId);
  const [entries, setEntries] = useState(personalEntries);
  const personal = useMemo(() => groupEntries(entries), [entries]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [legacy, setLegacy] = useState<PersonalEntry[]>([]);
  const [importFeedback, setImportFeedback] = useState("");
  const importKey = `${STORAGE_KEY}:imported:${personalAccountId}`;
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  const today = new Date().toISOString().slice(0, 10);
  const nextShow = shows.find(
    (show) => show.show_date && show.show_date >= today && !isCancelled(show)
  );


  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const old = JSON.parse(raw) as Partial<PersonalData> | null;
      const pending: PersonalEntry[] = [];
      for (const show of shows) {
        const note = old?.notes?.[show.id];
        if (typeof note === "string" && note.trim()) {
          pending.push({ show_id: show.id, entry_id: "note", content: note, done: false });
        }
        const todos = old?.todos?.[show.id];
        if (!Array.isArray(todos)) continue;
        for (const todo of todos) {
          if (typeof todo?.id !== "string" || typeof todo.text !== "string") continue;
          pending.push({ show_id: show.id, entry_id: todo.id, content: todo.text, done: todo.done === true });
        }
      }
      const imported = new Set<string>(JSON.parse(window.localStorage.getItem(importKey) ?? "[]"));
      setLegacy(pending.filter((entry) => !imported.has(`${entry.show_id}:${entry.entry_id}`)));
    } catch {
      // Browser data may be unavailable or invalid.
    }
  }, [shows, importKey]);

  async function persist(change: PersonalChange) {
    if (!personalAvailable || inFlight.current) return false;
    inFlight.current = true;
    setSaving(true);
    setFeedback("");
    try {
      const result = await savePersonalAction(change);
      if (result === false) throw new Error("Speichern fehlgeschlagen");
      setEntries((current) => {
        if ("entries" in change && Array.isArray(result)) {
          const updated = new Map(current.map((entry) => [`${entry.show_id}:${entry.entry_id}`, entry]));
          for (const entry of result) updated.set(`${entry.show_id}:${entry.entry_id}`, entry);
          return [...updated.values()];
        }
        if ("showId" in change) {
          const matches = (entry: PersonalEntry) => entry.show_id === change.showId && entry.entry_id === change.entryId;
          return change.kind === "delete"
            ? current.filter((entry) => !matches(entry))
            : current.map((entry) => matches(entry) ? (change.kind === "rename" ? { ...entry, content: change.content } : { ...entry, done: change.done === true }) : entry);
        }
        return current;
      });
      if (change.kind === "import") {
        try {
          const imported = new Set<string>(JSON.parse(window.localStorage.getItem(importKey) ?? "[]"));
          for (const entry of change.entries) imported.add(`${entry.show_id}:${entry.entry_id}`);
          window.localStorage.setItem(importKey, JSON.stringify([...imported]));
        } catch {
          // The originals stay in the browser if the import marker cannot be saved.
        }
        setLegacy([]);
        setImportFeedback("Browser-Einträge übernommen. Bereits gespeicherte Einträge wurden beibehalten.");
      } else {
        setFeedback("Gespeichert");
      }
      return true;
    } catch {
      const message = "Speichern fehlgeschlagen. Bitte versuche es erneut.";
      if (change.kind === "import") setImportFeedback(message);
      else setFeedback(message);
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const filteredShows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return shows
      .filter((show) => {
        const searchText = [
          show.venue,
          show.city,
          show.venue_address,
          show.program,
          show.schedule_notes,
          show.venue_access_details,
          show.tech_notes,
          show.piano_type,
          show.piano_notes,
          show.tech_contact,
          show.travel_notes,
          show.parking_details,
          show.accommodation_type,
          show.accommodation_hotel_name,
          show.accommodation_address,
          show.accommodation_notes,
          show.markus_notes,
          show.catering_details,
          show.backstage_notes,
          ...technikFields(show).flat(),
          show.piano_notes,
          show.tech_notes,
          travelNotes(show),
          ...(show.travel_legs ?? []).map((leg: TravelLeg) => Object.values(leg).join(" ")),
          ...accommodationFields(show).flat(),
          ...cateringFields(show).flat(),
          personal.notes[String(show.id)],
          ...(personal.todos[String(show.id)] || []).map((todo) => todo.text),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        const matchesSearch =
          !normalizedQuery || searchText.includes(normalizedQuery);

        const isPast = show.show_date && show.show_date < today;
        const isFuture = !show.show_date || show.show_date >= today;
        const cancelled = isCancelled(show);

        const matchesFilter =
          filter === "alle" ||
          (filter === "kommend" && isFuture && !cancelled) ||
          (filter === "vergangen" && (isPast || cancelled)) ||
          (filter === "abgesagt" && cancelled);

        return matchesSearch && matchesFilter;
      })
      .sort((a, b) => String(a.show_date || "").localeCompare(String(b.show_date || "")));
  }, [shows, query, filter, today, personal]);

  const groupedShows = useMemo(() => {
    const groups = new Map<string, any[]>();
    for (const show of filteredShows) {
      const date = show.show_date ? new Date(`${show.show_date}T12:00:00`) : null;
      const key = date && !Number.isNaN(date.getTime())
        ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
        : "ohne-datum";
      const current = groups.get(key) ?? [];
      current.push(show);
      groups.set(key, current);
    }
    return [...groups.entries()].map(([key, monthShows]) => ({
      key,
      label: key === "ohne-datum"
        ? "Ohne Datum"
        : new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" })
            .format(new Date(`${key}-01T12:00:00`)),
      shows: monthShows,
    }));
  }, [filteredShows]);

  function openShow(id: string) {
    setSelectedId(id);
    dialog.current?.showModal();
  }

  function personalEditor(showId: string, compact = false) {
    const savedNote = personal.notes[showId] ?? "";
    const note = noteDrafts[showId] ?? savedNote;
    const Editor = compact ? PersonalEditor : DrawerPersonalEditor;
    return (
      <Editor
        key={showId}
        compact={compact}
        savedNote={savedNote}
        note={note}
        noteChanged={note !== savedNote}
        onNoteChange={(value) => setNoteDrafts((drafts) => ({ ...drafts, [showId]: value }))}
        onSaveNote={() => persist({ kind: "save", entries: [{
          show_id: showId, entry_id: "note", content: note, done: false,
        }] })}
        todos={personal.todos[showId] ?? []}
        onAddTodo={(text) => persist({ kind: "save", entries: [{
          show_id: showId, entry_id: crypto.randomUUID(), content: text, done: false,
        }] })}
        onRenameTodo={(entryId, content) => persist({ kind: "rename", showId, entryId, content })}
        onToggleTodo={(todo) => void persist({ kind: "toggle", showId, entryId: todo.id, done: !todo.done })}
        onDeleteTodo={(todoId) => persist({ kind: "delete", showId, entryId: todoId })}
        personalDisabled={!personalAvailable || saving}
        personalFeedback={saving ? "Speichert …" : feedback}
      />
    );
  }

  return (
    <div className="min-w-0">
      <h1 className="mb-5 text-2xl font-bold">Meine Shows</h1>

      <div className="mb-6 grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="markus-calendar-title" className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:p-5">
          <h2 id="markus-calendar-title" className="mb-3 text-lg font-bold">Kalender & Abwesenheiten</h2>
          <BookingCalendar shows={shows} absences={absences} canEditMarkus
            createAction={createAbsenceAction} deleteAction={deleteAbsenceAction}
            onShowClick={openShow} />
        </section>

        <div className="relative min-w-0">
          <section className="flex max-h-[32rem] flex-col rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:p-5 xl:absolute xl:inset-0 xl:max-h-none">
            <h2 className="shrink-0 text-lg font-bold">Dein nächster Auftritt</h2>
            {nextShow ? (
              <div className="mt-3 min-h-0 space-y-2 overflow-y-auto overscroll-contain" tabIndex={0} aria-label="Details zum nächsten Auftritt" role="region">
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-medium text-zinc-600">{formatDate(nextShow.show_date)}</p>
                    <p className="break-words text-lg font-bold leading-tight">{nextShow.venue || nextShow.city || nextShow.program || "Show"}</p>
                    {(nextShow.venue_address || (nextShow.venue && nextShow.city)) && (
                      <p className="break-words text-xs text-zinc-600">{nextShow.venue_address || nextShow.city}</p>
                    )}
                    {nextShow.program && (nextShow.venue || nextShow.city) && (
                      <p className="break-words text-xs font-semibold">{nextShow.program}</p>
                    )}
                  </div>
                  <dl className="grid grid-cols-3 gap-2 rounded-xl bg-[#fbf7ef] px-3 py-2 text-xs sm:grid-cols-1 sm:gap-1">
                    {[
                      ["Showbeginn", nextShow.start_time],
                      ["Ankunft", nextShow.arrival_time],
                      ["Soundcheck", nextShow.soundcheck_time],
                    ].map(([label, time]) => (
                      <div key={label} className="sm:flex sm:justify-between sm:gap-3">
                        <dt className="text-zinc-600">{label}</dt>
                        <dd className="whitespace-nowrap font-bold">{time ? `${String(time).slice(0, 5)} Uhr` : "Offen"}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <p className="text-sm text-zinc-700">
                  <strong>Instrument</strong> · {instrumentSummary(nextShow)}
                </p>
                {nextShow.venue_access_details?.trim() && (
                  <p className="whitespace-pre-wrap break-words text-sm text-zinc-700">
                    <strong>Zugang / Treffpunkt</strong> · {nextShow.venue_access_details}
                  </p>
                )}
                {nextShow.markus_notes?.trim() && (
                  <section className="rounded-xl bg-lime-50 p-3 text-sm">
                    <h3 className="font-bold">Notizen für Markus</h3>
                    <p className="mt-1 whitespace-pre-wrap break-words">{nextShow.markus_notes}</p>
                  </section>
                )}
                {personalEditor(nextShow.id, true)}
              </div>
            ) : <p className="mt-3 text-sm text-zinc-600">Keine kommende Show eingetragen.</p>}
            {nextShow && (
              <footer className="mt-auto shrink-0 pt-3">
                <div className="border-t border-black/10 pt-3">
                  <button type="button" onClick={() => openShow(String(nextShow.id))}
                    className="rounded-xl bg-[#fbf7ef] px-4 py-2 text-sm font-bold hover:bg-lime-100">
                    Show-Details öffnen
                  </button>
                </div>
              </footer>
            )}
          </section>
        </div>
      </div>

        <section id="markus-shows" className="scroll-mt-6">
          <div className="mb-3 flex items-end justify-between gap-4">
            <h2 className="text-xl font-bold text-[#191917]">Showliste</h2>
            <p className="text-xs font-bold text-[#aaa59d]">
              {filteredShows.length} angezeigt
            </p>
          </div>

          <div className="mb-3 rounded-[1.4rem] bg-white p-3 shadow-sm ring-1 ring-black/5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Location, Stadt, Programm, Notiz …"
                className="h-11 min-w-0 flex-1 rounded-xl border border-black/10 bg-[#fbf7ef] px-4 text-sm font-semibold text-[#292621] outline-none placeholder:text-[#aaa59d] focus:border-black/25"
              />

              <div className="flex flex-wrap gap-1.5">
                <FilterButton
                  active={filter === "kommend"}
                  onClick={() => setFilter("kommend")}
                >
                  Kommend
                </FilterButton>
                <FilterButton
                  active={filter === "vergangen"}
                  onClick={() => setFilter("vergangen")}
                >
                  Vergangen
                </FilterButton>
                <FilterButton
                  active={filter === "abgesagt"}
                  onClick={() => setFilter("abgesagt")}
                >
                  Abgesagt
                </FilterButton>
                <FilterButton
                  active={filter === "alle"}
                  onClick={() => setFilter("alle")}
                >
                  Alle
                </FilterButton>
              </div>
            </div>
          </div>

          {!personalAvailable && <p role="alert" className="my-3 text-sm text-red-800">Persönliche Notizen und To-dos sind gerade nicht verfügbar.</p>}
          {personalAvailable && legacy.length > 0 && (
            <button type="button" disabled={saving} onClick={() => void persist({ kind: "import", entries: legacy })}
              className="mb-3 rounded-xl bg-white px-4 py-2 text-sm font-bold ring-1 ring-black/10">
              Einträge aus diesem Browser übernehmen
            </button>
          )}

          {importFeedback && <p role="status" className="mb-3 text-sm">{importFeedback}</p>}

          {groupedShows.length ? (
            <div className="space-y-5">
              {groupedShows.map((group) => (
                <div key={group.key} className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xl font-black capitalize">{group.label}</h3>
                    <span className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-zinc-500 ring-1 ring-black/5">
                      {group.shows.length} {group.shows.length === 1 ? "Show" : "Shows"}
                    </span>
                  </div>
                  <div className="overflow-hidden rounded-[1.7rem] bg-white shadow-lg shadow-black/[0.03] ring-1 ring-black/5">
                    <div className={`hidden gap-3 border-b border-black/5 px-5 py-3 text-[10px] font-black uppercase tracking-[0.12em] text-zinc-400 md:grid ${showColumns}`}>
                      <span>Datum</span>
                      <span>Location</span>
                      <span>Programm</span>
                      <span>Status</span>
                      <span className="text-right">Aktion</span>
                    </div>
                    {group.shows.map((show: any) => (
                      <MarkusShow
                        key={show.id}
                        show={show}
                        onOpen={() => openShow(String(show.id))}
                        first={false}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-[1.7rem] bg-white p-10 text-center text-sm font-semibold text-[#969189] shadow-lg shadow-black/[0.03] ring-1 ring-black/5">
              Keine passenden Shows gefunden.
            </div>
          )}
        </section>

      <dialog ref={dialog} aria-labelledby="show-details-title"
        className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-[#fffdf9] backdrop:bg-black/40 sm:w-[min(44rem,85vw)]"
        onClick={(event) => {
          if (event.target !== event.currentTarget || event.detail === 0) return;

          const drawer = event.currentTarget.getBoundingClientRect();
          if (event.clientX < drawer.left || event.clientX >= drawer.right ||
              event.clientY < drawer.top || event.clientY >= drawer.bottom) {
            event.currentTarget.close();
          }
        }}
        onClose={() => setSelectedId(undefined)}>
        {selected && (
          <>
            <header className="sticky top-0 z-10 flex justify-between gap-3 border-b border-zinc-200 bg-[#fffdf9] px-4 py-3 sm:px-5">
              <div>
                <p className="text-xs font-semibold tabular-nums text-zinc-600">{formatDate(selected.show_date)}</p>
                <h2 id="show-details-title" className="text-xl font-bold">{selected.venue || selected.program || "Show"}</h2>
                {selected.venue && selected.program?.trim() && (
                  <p className="mt-1 break-words text-sm text-zinc-600">{selected.program}</p>
                )}
              </div>
              <button type="button" autoFocus onClick={() => dialog.current?.close()} className="self-start rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-zinc-50">Schließen</button>
            </header>
            <MarkusShowDetails show={selected} personalEditor={personalEditor(selected.id)} />
          </>
        )}
      </dialog>

    </div>
  );
}

function MarkusShow({
  show,
  onOpen,
  first,
}: {
  show: any;
  onOpen: () => void;
  first: boolean;
}) {
  const readiness = showReadiness(show);

  return (
    <article
      id={`markus-show-${show.id}`}
      className="scroll-mt-6"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
      className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-t border-black/5 px-5 py-4 text-left transition first:border-t-0 hover:bg-[#f7f3eb] focus-visible:outline-2 focus-visible:-outline-offset-2 md:gap-y-0 ${showColumns}`}
      >
        <div className="col-start-1 row-start-1 md:col-auto md:row-auto">
          <p className="text-sm font-black text-zinc-950">
            {formatDate(show.show_date)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-zinc-400">
            {weekday(show.show_date)}
          </p>
        </div>

        <div className="col-start-1 min-w-0 md:col-auto">
          <p className="truncate text-[15px] font-black text-zinc-950">
            {show.venue || "Location offen"}
          </p>
          <p className="mt-1 truncate text-[11px] font-semibold text-zinc-400">
            {show.city || "Ort offen"}
          </p>
        </div>

        <div className="col-start-1 min-w-0 md:col-auto">
          <p className="truncate text-sm font-bold text-zinc-700">
            {show.program || "Programm offen"}
          </p>
          <p className="mt-1 truncate text-[11px] font-semibold text-zinc-400">
            {show.start_time ? `${show.start_time} Uhr` : "Beginn offen"}
          </p>
        </div>

        <div className="col-start-2 row-start-1 justify-self-end md:col-auto md:row-auto md:justify-self-start">
          <ReadinessPill state={readiness} />
        </div>
        <span className="col-start-2 row-start-2 self-center text-right md:col-auto md:row-auto text-sm font-bold text-zinc-500">
          <span className="underline">Details</span>
        </span>
      </button>

    </article>
  );
}

type DetailField = [label: string, value?: string | null];

function DetailFields({ fields }: { fields: DetailField[] }) {
  const visible = fields.filter(([, value]) => value?.trim());
  if (!visible.length) return null;

  return (
    <dl className="mt-2 grid gap-x-4 gap-y-2 sm:grid-cols-2">
      {visible.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-semibold text-zinc-600">{label}</dt>
          <dd className="whitespace-pre-wrap break-words text-zinc-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const detailCard = "min-w-0 rounded-xl border border-black/5 bg-white p-3 text-sm";

function DetailCard({ title, fields = [], notes = [] }: {
  title: string;
  fields?: DetailField[];
  notes?: (string | null | undefined)[];
}) {
  const visibleNotes = notes.filter((note) => note?.trim());
  if (!visibleNotes.length && !fields.some(([, value]) => value?.trim())) return null;

  return (
    <section className={detailCard}>
      <h3 className="font-bold">{title}</h3>
      <DetailFields fields={fields} />
      {visibleNotes.map((note, index) => (
        <p key={index} className="mt-2 whitespace-pre-wrap break-words text-zinc-700">{note}</p>
      ))}
    </section>
  );
}

function MarkusShowDetails({ show, personalEditor }: { show: any; personalEditor: React.ReactNode }) {
  const venueAddress = show.venue_address?.split(/\r?\n/)
    .map((line: string) => line.trim().replace(/,+$/, ""))
    .filter(Boolean)
    .join(", ");

  return (
    <div className="border-t border-black/5 bg-[#fffdf9] px-5 pb-5 pt-4">
      <ShowTimeline show={show} />

      {show.markus_notes?.trim() && (
        <section className="mt-3 rounded-xl bg-lime-50 p-3 text-sm">
          <h3 className="font-bold">Notizen für Markus</h3>
          <p className="mt-1 whitespace-pre-wrap break-words">{show.markus_notes}</p>
        </section>
      )}

      <div className="mt-3 grid gap-3">
        {(venueAddress || show.venue_access_details?.trim()) && (
          <section className={detailCard}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                <h3 className="font-bold">Spielstätte & Zugang</h3>
                {venueAddress && <p className="mt-1 break-words text-zinc-700">{venueAddress}</p>}
              </div>
              {venueAddress && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(venueAddress)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[#f3eee5] px-3 font-semibold hover:bg-[#ebe3d5] focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Navigation öffnen <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
            {show.venue_access_details?.trim() && (
              <p className="mt-2 whitespace-pre-wrap break-words text-zinc-700">{show.venue_access_details}</p>
            )}
          </section>
        )}
        <DetailCard title="Ablauf & Besonderheiten" notes={[show.schedule_notes]} />
        <DetailCard title="Piano & Technik" fields={technikFields(show)} notes={[show.piano_notes, show.tech_notes]} />
        <TravelDetails show={show} />
        <div className="grid items-start gap-3 sm:grid-cols-2 empty:hidden">
          <DetailCard title="Unterkunft" fields={accommodationFields(show)} notes={[show.accommodation_notes]} />
          <DetailCard title="Catering & Backstage" fields={cateringFields(show)} notes={[show.catering_details, show.backstage_notes]} />
        </div>
      </div>

      {personalEditor}
    </div>
  );
}

function PersonalEditor({
  compact, savedNote, note, onNoteChange, noteChanged, onSaveNote,
  personalDisabled, personalFeedback, todos, onAddTodo, onRenameTodo, onToggleTodo, onDeleteTodo,
}: {
  compact: boolean;
  savedNote: string;
  note: string;
  onNoteChange: (value: string) => void;
  noteChanged: boolean;
  onSaveNote: () => Promise<boolean>;
  personalDisabled: boolean;
  personalFeedback: string;
  todos: Todo[];
  onAddTodo: (text: string) => Promise<boolean>;
  onRenameTodo: (id: string, text: string) => Promise<boolean>;
  onToggleTodo: (todo: Todo) => void;
  onDeleteTodo: (id: string) => Promise<boolean>;
}) {
  const [editingNote, setEditingNote] = useState(true);
  const [taskDraft, setTaskEditor] = useState<{ id?: string; text: string } | null>(null);
  const taskEditor = taskDraft ?? (compact ? { text: "" } : null);
  const actionClass = "shrink-0 text-xs font-semibold underline underline-offset-2 disabled:opacity-50";
  const inputClass = "w-full min-w-0 rounded-lg border border-black/15 bg-white p-2 text-sm";

  return (
    <div className="mt-3 space-y-3 border-t border-black/10 pt-3 text-sm">
      <section className="rounded-xl bg-[#eef5ff] p-3 ring-1 ring-[#d9e6fa]">
        <div className="flex justify-between gap-2">
          <h3 className="font-bold">Meine Notiz</h3>
          {!compact && !editingNote && <button type="button" className={actionClass} disabled={personalDisabled}
            onClick={() => setEditingNote(true)}>{savedNote.trim() ? "Bearbeiten" : "+ Notiz"}</button>}
        </div>
        {(compact || editingNote) ? (
          <form className="mt-2 space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            if (await onSaveNote()) setEditingNote(false);
          }}>
            <textarea aria-label="Meine Notiz" className={inputClass} rows={2} maxLength={20000}
              value={note} onChange={(event) => onNoteChange(event.target.value)} disabled={personalDisabled} />
            <div className="flex gap-3">
              <button className={actionClass} disabled={personalDisabled || !noteChanged}>Speichern</button>
              <button type="button" className={actionClass} disabled={personalDisabled} onClick={() => {
                onNoteChange(savedNote);
                setEditingNote(false);
              }}>Abbrechen</button>
            </div>
          </form>
        ) : savedNote.trim() && <p className="mt-1 whitespace-pre-wrap break-words">{savedNote}</p>}
      </section>

      <section className="rounded-xl bg-[#effbf1] p-3 ring-1 ring-[#d4eed9]">
        <div className="flex justify-between gap-2">
          <h3 className="font-bold">Meine To-dos</h3>
          {!compact && <button type="button" className={actionClass} disabled={personalDisabled || Boolean(taskEditor)}
            onClick={() => setTaskEditor({ text: "" })}>+ To-do</button>}
        </div>
        <ul className="mt-1 space-y-1">
          {todos.map((todo) => (
            <li key={todo.id} className="flex items-start gap-2">
              <input type="checkbox" className="mt-1 shrink-0 accent-lime-600" aria-label={`Erledigt: ${todo.text}`}
                checked={todo.done} disabled={personalDisabled} onChange={() => onToggleTodo(todo)} />
              <span className={`min-w-0 flex-1 break-words ${todo.done ? "text-zinc-500 line-through" : ""}`}>{todo.text}</span>
              <button type="button" className={actionClass} disabled={personalDisabled || Boolean(taskEditor?.id)}
                onClick={() => setTaskEditor({ id: todo.id, text: todo.text })}>Bearbeiten</button>
            </li>
          ))}
        </ul>
        {taskEditor && (
          <form className="mt-2 space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            const text = taskEditor.text.trim();
            if (!text) return;
            const saved = taskEditor.id ? await onRenameTodo(taskEditor.id, text) : await onAddTodo(text);
            if (saved) setTaskEditor(null);
          }}>
            <input aria-label={taskEditor.id ? "To-do bearbeiten" : "Neues To-do"} className={inputClass}
              value={taskEditor.text} maxLength={20000} disabled={personalDisabled}
              onChange={(event) => setTaskEditor({ ...taskEditor, text: event.target.value })} />
            <div className="flex flex-wrap gap-3">
              <button className={actionClass} disabled={personalDisabled || !taskEditor.text.trim()}>{taskEditor.id ? "Speichern" : "Hinzufügen"}</button>
              <button type="button" className={actionClass} disabled={personalDisabled}
                onClick={() => setTaskEditor(null)}>Abbrechen</button>
              {taskEditor.id && (
                <button type="button" className={`${actionClass} text-red-800`} disabled={personalDisabled}
                  onClick={async () => {
                    if (taskEditor.id && await onDeleteTodo(taskEditor.id)) setTaskEditor(null);
                  }}>Löschen</button>
              )}
            </div>
          </form>
        )}
      </section>
      {personalFeedback && <p role="status" className="text-xs text-zinc-700">{personalFeedback}</p>}
    </div>
  );
}

function DrawerPersonalEditor({
  note,
  onNoteChange,
  noteChanged,
  onSaveNote,
  personalDisabled,
  personalFeedback,
  todos,
  onAddTodo,
  onRenameTodo,
  onToggleTodo,
  onDeleteTodo,
}: {
  note: string;
  onNoteChange: (value: string) => void;
  noteChanged: boolean;
  onSaveNote: () => void;
  personalDisabled: boolean;
  personalFeedback: string;
  todos: Todo[];
  onAddTodo: (text: string) => Promise<boolean>;
  onRenameTodo: (id: string, text: string) => Promise<boolean>;
  onToggleTodo: (todo: Todo) => void;
  onDeleteTodo: (todoId: string) => void;
}) {
  const [todoText, setTodoText] = useState("");
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  return (
    <div>
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
    <div className="rounded-2xl bg-[#eef5ff] p-2 ring-1 ring-[#d9e6fa]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.13em] text-[#6683aa]">
            ✏️ Meine Notizen
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-[#879bb7]">
            Nur in deinem Konto sichtbar.
          </p>
        </div>
      </div>
      <textarea
        aria-label="Meine Notizen"
        value={note}
        maxLength={20000}
        disabled={personalDisabled}
        onChange={(event) => onNoteChange(event.target.value)}
        placeholder="Noten prüfen, Treffpunkt merken, Frage für Sonja …"
        rows={4}
        className="mt-3 w-full resize-y rounded-xl border border-[#cfddf1] bg-white/80 px-3 py-2.5 text-sm font-semibold leading-5 text-[#303944] outline-none placeholder:text-[#a5b2c2] focus:border-[#8ba7ca]"
      />
      <button type="button" onClick={onSaveNote} disabled={personalDisabled || !noteChanged}
        className="mt-2 rounded-lg bg-white px-3 py-2 font-bold disabled:opacity-50">
        Notiz speichern
      </button>

    </div>

    <div className="rounded-2xl bg-[#effbf1] p-2 ring-1 ring-[#d4eed9]">
      <p className="text-[10px] font-black uppercase tracking-[.13em] text-[#5f9368]">
        ✓ Meine To-dos
      </p>
      <p className="mt-0.5 text-[11px] font-semibold text-[#86a78d]">
        Kleine persönliche Checkliste für diese Show.
      </p>

      <div className="mt-3 space-y-2">
        {todos.map((todo) => (
          <div
            key={todo.id}
            className="flex items-center gap-2 rounded-xl bg-white/75 px-3 py-2"
          >
            <button
              type="button"
              disabled={personalDisabled}
              aria-pressed={todo.done}
              aria-label={`Erledigt: ${todo.text}`}
              onClick={() => onToggleTodo(todo)}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-black ${
                todo.done
                  ? "border-[#75b67f] bg-[#75b67f] text-white"
                  : "border-[#a8c9ae] bg-white text-transparent"
              }`}
            >
              ✓
            </button>
            {edit?.id === todo.id ? (
              <form className="flex min-w-0 flex-1 flex-wrap gap-2" onSubmit={async (event) => {
                event.preventDefault();
                const text = edit.text.trim();
                if (text && await onRenameTodo(todo.id, text)) setEdit(null);
              }}>
                <input aria-label="To-do bearbeiten" className="min-w-0 flex-1 rounded border border-[#cfe6d3] px-2"
                  value={edit.text} maxLength={20000} disabled={personalDisabled}
                  onChange={(event) => setEdit({ id: todo.id, text: event.target.value })} />
                <button disabled={personalDisabled || !edit.text.trim()} className="text-xs font-bold">Speichern</button>
                <button type="button" className="text-xs" onClick={() => setEdit(null)}>Abbrechen</button>
              </form>
            ) : <>
            <span
              className={`min-w-0 flex-1 text-sm font-semibold ${
                todo.done
                  ? "text-[#91a395] line-through"
                  : "text-[#354438]"
              }`}
            >
              {todo.text}
            </span>
            <button type="button" className="text-xs underline" disabled={personalDisabled}
              onClick={() => setEdit({ id: todo.id, text: todo.text })}>Bearbeiten</button>
            </>}
            <button
              type="button"
              disabled={personalDisabled}
              onClick={() => onDeleteTodo(todo.id)}
              className="text-base font-black text-[#a8b9ab] hover:text-red-500"
              aria-label="To-do löschen"
            >
              ×
            </button>
          </div>
        ))}

        {!todos.length && (
          <p className="py-1 text-xs font-semibold text-[#91a395]">
            Noch keine persönlichen To-dos.
          </p>
        )}
      </div>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const clean = todoText.trim();
          if (clean) void onAddTodo(clean).then((saved) => { if (saved) { setTodoText(""); } });
        }}
      >
        <input
          aria-label="Neues To-do"
          value={todoText}
          maxLength={20000}
          disabled={personalDisabled}
          onChange={(event) => setTodoText(event.target.value)}
          placeholder="Neues To-do …"
          className="h-10 min-w-0 flex-1 rounded-xl border border-[#cfe6d3] bg-white/85 px-3 text-sm font-semibold outline-none placeholder:text-[#9eb2a2] focus:border-[#8fbd97]"
        />
        <button
          type="submit"
          disabled={personalDisabled || !todoText.trim()}
          className="rounded-xl bg-white px-3 text-xs font-black text-[#47744f] ring-1 ring-[#c5dfca] hover:bg-[#f9fffa]"
        >
          + Hinzufügen
        </button>
      </form>
    </div>
    </div>
    <p role="status" className="mt-2 text-zinc-700">{personalFeedback}</p>
    </div>
  );
}

function ShowTimeline({ show }: { show: any }) {
  const items = [
    ["Ankunft", show.arrival_time],
    ["Aufbau", show.setup_time],
    ["Soundcheck", show.soundcheck_time],
    ["Einlass", show.entry_time],
    ["SHOW", show.start_time],
  ];

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-zinc-200 ring-1 ring-black/5 sm:grid-cols-5">
      {items.map(([label, value]) => (
        <div
          key={label}
          className={`px-3 py-2.5 ${label === "SHOW" ? "col-span-2 bg-[#18181b] text-white sm:col-span-1" : "bg-[#fbf7ef]"}`}
        >
          <p
            className={`text-[9px] font-black uppercase tracking-[.13em] ${
              label === "SHOW" ? "text-white/75" : "text-zinc-600"
            }`}
          >
            {label}
          </p>
          <p className="mt-1 text-base font-black">
            {value ? `${value} Uhr` : "—"}
          </p>
        </div>
      ))}
    </div>
  );
}

function FilterButton({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2.5 text-xs font-black transition ${
        active
          ? "bg-[#191917] text-white"
          : "bg-[#fbf7ef] text-[#625d56] hover:bg-[#f2eee6]"
      }`}
    >
      {children}
    </button>
  );
}

function ReadinessPill({
  state,
}: {
  state: { label: string; tone: "green" | "amber" | "pink" | "red" };
}) {
  const cls =
    state.tone === "red"
      ? "bg-red-100 text-red-800"
      : state.tone === "green"
      ? "bg-[#e8f8d8] text-[#54852b]"
      : state.tone === "pink"
        ? "bg-[#ffe2e9] text-[#c14b68]"
        : "bg-[#fff0d9] text-[#b47724]";

  return (
    <span
      className={`w-fit whitespace-nowrap rounded-full px-3 py-1.5 text-[10px] font-black ${cls}`}
    >
      {state.label}
    </span>
  );
}

function EmptyText({ children }: { children: React.ReactNode }) {
  return (
    <p className="py-8 text-center text-sm font-semibold text-[#aaa59d]">
      {children}
    </p>
  );
}

function showReadiness(show: any): {
  label: string;
  tone: "green" | "amber" | "pink" | "red";
} {
  if (isCancelled(show)) return { label: "Abgesagt", tone: "red" };
  if (travelIsOpen(show)) return { label: "Anreise offen", tone: "pink" };
  if (hotelIsOpen(show)) return { label: "Hotel offen", tone: "amber" };
  if (!show.soundcheck_time)
    return { label: "Soundcheck offen", tone: "amber" };
  return { label: "Alles geklärt", tone: "green" };
}

function travelIsOpen(show: any) {
  const status = normalize(
    show.travel_status ||
      show.travel_planning_status ||
      show.travel_requirement ||
      show.travel_required
  );

  if (
    ["not_required", "nicht erforderlich", "nicht_erforderlich", "none", "no", "false"].includes(
      status
    )
  ) {
    return false;
  }

  const legs: TravelLeg[] = show.travel_legs ?? [];
  if (legs.length) {
    return legs.some((leg) => ["Zug", "Fähre", "Flug"].includes(leg.transport_type) && !leg.booked);
  }
  if (status === "planning_required") return true;

  const hasTravelInfo = Boolean(
    show.travel_notes ||
      show.parking_details ||
      show.travel_type ||
      show.travel_mode ||
      show.arrival_time
  );

  return !hasTravelInfo;
}

function hotelIsOpen(show: any) {
  const type = normalize(show.accommodation_status || show.accommodation_type);

  if (
    [
      "nicht erforderlich",
      "nicht_erforderlich",
      "not_required",
      "self_funded",
      "private_stay",
      "keine",
      "none",
      "no",
      "false",
    ].includes(type)
  ) {
    return false;
  }

  return !Boolean(
    show.accommodation_hotel_name ||
      show.accommodation_address ||
      show.accommodation_buyout ||
      show.accommodation_notes
  );
}

function isCancelled(show: any) {
  return ["abgesagt", "storniert", "cancelled", "canceled"].includes(
    normalize(show.internal_status)
  );
}

function normalize(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function weekday(date?: string | null) {
  if (!date) return "";
  return new Intl.DateTimeFormat("de-DE", { weekday: "short" }).format(
    new Date(`${date}T12:00:00`)
  );
}

function availability(status?: string | null, legacy?: boolean) {
  if (status === "available" || (!status && legacy)) return "Vorhanden";
  if (status === "unavailable") return "Nicht vorhanden";
  if (status === "open") return "Offen";
  return null;
}

function instrumentSummary(show: {
  tech_piano_status?: string | null;
  tech_piano_model?: string | null;
  piano_type?: string | null;
  epiano_status?: string | null;
  epiano_available?: boolean | null;
  tech_epiano_model?: string | null;
}) {
  const legacyPiano = show.piano_type?.trim();
  const legacyUnavailable = /^(nein|no)$/i.test(legacyPiano ?? "");
  const piano = show.tech_piano_status || (legacyUnavailable ? "unavailable" : legacyPiano ? "available" : "open");
  const epiano = show.epiano_status || (show.epiano_available ? "available" : "open");
  if (piano === "unavailable" && epiano === "unavailable") return "Kein Instrument vor Ort";

  const instruments = [
    { label: "Klavier / Flügel", status: piano, model: show.tech_piano_model?.trim() || (legacyUnavailable ? "" : legacyPiano) },
    { label: "E-Piano", status: epiano, model: show.tech_epiano_model?.trim() },
  ];
  return instruments.map(({ label, status, model }) => {
    if (status === "available") return model ? `${label}: ${model}` : `${label} vorhanden`;
    return `${label} ${status === "unavailable" ? "nicht vorhanden" : "noch offen"}`;
  }).join(" · ");
}

function technikFields(show: any): DetailField[] {
  return [
    ["Ton", availability(show.tech_sound_status, show.tech_sound_available)],
    ["Licht", availability(show.tech_lights_status, show.tech_lights_available)],
    ["Klavier / Flügel", [availability(show.tech_piano_status), show.tech_piano_model || show.piano_type].filter(Boolean).join(" · ")],
    ["E-Piano", [availability(show.epiano_status, show.epiano_available), show.tech_epiano_model].filter(Boolean).join(" · ")],
    ["Technik-Kontakt", show.tech_contact],
    ["Telefon", show.tech_phone],
  ];
}

type TravelLeg = {
  direction: string;
  transport_type: string;
  booked?: boolean | null;
  from_place?: string | null;
  to_place?: string | null;
  departure_at?: string | null;
  arrival_at?: string | null;
  booking_info?: string | null;
  driver_name?: string | null;
  meeting_point?: string | null;
  meeting_time?: string | null;
  pickup_contact?: string | null;
  pickup_phone?: string | null;
  parking_status?: string | null;
  loading_zone_status?: string | null;
  notes?: string | null;
};

const travelDirections = [
  { value: "outbound", label: "Hinfahrt" },
  { value: "return", label: "Rückfahrt" },
];

const travelStatusLabels: Record<string, string> = {
  available: "vorhanden",
  unavailable: "nicht vorhanden",
  open: "offen",
};

function travelDateTime(value?: string | null) {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})/);
  return match ? `${match[3]}.${match[2]}.${match[1]} · ${match[4]} Uhr` : value;
}

function TravelDetails({ show }: { show: any }) {
  const legs: TravelLeg[] = show.travel_legs ?? [];
  const notes = travelNotes(show);
  return (
    <section className={detailCard}>
      <h3 className="font-bold">Anreise & Abreise</h3>
      {!legs.length && (show.travel_planning_status === "not_required" || travelIsOpen(show)) && <p className="mt-2 text-zinc-700">
        {show.travel_planning_status === "not_required" ? "Keine Reiseplanung nötig" : "Offen"}
      </p>}
      {travelDirections.map(({ value, label }) => {
        const directionLegs = legs.filter((leg) => leg.direction === value);
        if (!directionLegs.length) return null;
        return (
          <div key={value} className="mt-3 space-y-2">
            <h4 className="text-xs font-semibold text-zinc-600">{label}</h4>
            {directionLegs.map((leg, index) => <TravelLegCard key={index} leg={leg} />)}
          </div>
        );
      })}
      {notes && <p className="mt-2 whitespace-pre-wrap break-words text-zinc-700">{notes}</p>}
    </section>
  );
}

function TravelLegCard({ leg }: { leg: TravelLeg }) {
  const bookable = ["Zug", "Fähre", "Flug"].includes(leg.transport_type);
  const route = [leg.from_place, leg.to_place].filter(Boolean).join(" → ");
  const driver = leg.driver_name?.trim();
  const meetingTime = leg.meeting_time?.trim();
  const isClock = (value?: string) => /^(?:[01]?\d|2[0-3])[:.][0-5]\d(?:\s*Uhr)?$/i.test(value ?? "");
  const fieldsSwapped = leg.transport_type === "Auto" && isClock(driver)
    && Boolean(meetingTime && /\p{L}/u.test(meetingTime) && !isClock(meetingTime));
  const details: DetailField[] = [
    ["Abfahrt", travelDateTime(leg.departure_at)],
    ["Ankunft", travelDateTime(leg.arrival_at)],
    ["Fahrer:in", fieldsSwapped ? meetingTime : driver],
    ["Treffpunkt", leg.meeting_point],
    ["Treffzeit", fieldsSwapped ? driver : meetingTime],
    ["Abholung", [leg.pickup_contact, leg.pickup_phone].filter(Boolean).join(" · ")],
    ["Parkplatz", travelStatusLabels[leg.parking_status ?? ""]],
    ["Ladezone", travelStatusLabels[leg.loading_zone_status ?? ""]],
    ["Buchung", leg.booking_info],
  ];

  return (
    <div className="rounded-xl bg-[#fbf7ef] px-3 py-2.5 ring-1 ring-black/5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-bold">{leg.transport_type}</span>
        {route && <span className="min-w-0 break-words text-zinc-700">{route}</span>}
        {bookable && (
          <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${leg.booked ? "bg-lime-100 text-lime-900" : "bg-amber-100 text-amber-900"}`}>
            {leg.booked ? "Gebucht" : "Offen"}
          </span>
        )}
      </div>
      <DetailFields fields={details} />
      {leg.notes?.trim() && <p className="mt-2 whitespace-pre-wrap break-words text-zinc-700">{leg.notes}</p>}
    </div>
  );
}

function travelNotes(show: any) {
  return [
    show.travel_mode || show.travel_type,
    show.parking_available === true && "Parkplatz vorhanden",
    show.loading_zone_available === true && "Ladezone vorhanden",
    show.no_parking_available === true && "Keine Parkmöglichkeit",
    show.public_transport_recommended === true && "ÖPNV empfohlen",
    show.parking_details,
    show.travel_notes,
  ].filter(Boolean).join("\n");
}

function accommodationFields(show: any): DetailField[] {
  const status = show.accommodation_status;
  const labels: Record<string, string> = {
    not_required: "Keine Unterkunft erforderlich",
    organizer: "Vom Veranstalter gestellt",
    open: "Offen",
    buyout: "Buyout",
    self_funded: "Selbst organisiert · ohne Kostenübernahme",
    private_stay: "Private Übernachtung",
  };
  return [
    ["Unterkunft", show.accommodation_hotel_name],
    ["Status", [labels[status] ?? (!status ? show.accommodation_type : null), show.accommodation_booked && "Gebucht"].filter(Boolean).join(" · ")],
    ["Adresse", show.accommodation_address],
    ["Buchungsreferenz", show.accommodation_booking_ref],
    ["Check-in", show.accommodation_checkin],
    ["Check-out", show.accommodation_checkout],
    ["Buyout", show.accommodation_buyout ? String(show.accommodation_buyout) : null],
  ];
}

function cateringFields(show: any): DetailField[] {
  const status = show.catering_structured_status;
  const labels: Record<string, string> = { available: "Vorgesehen", unavailable: "Nicht vorgesehen", open: "Offen" };
  return [
    ["Catering", labels[status] ?? (!status ? show.catering_status : null)],
    ["Backstage-Raum", availability(show.backstage_status, show.backstage_room_available)
      ?? (!show.backstage_status && show.backstage_no_room ? "Nicht vorhanden" : null)],
    ["Spiegel", availability(show.backstage_mirror_status, show.backstage_mirror_available)],
    ["Sitzgelegenheit", availability(show.backstage_seating_status, show.backstage_seating_available)],
    ["Tisch", availability(show.backstage_table_status, show.backstage_table_available)],
  ];
}
