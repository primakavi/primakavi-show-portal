import type { ReactNode } from "react";
import { competitionStatuses, type Competition } from "./competition";

type Contact = { id: string; name: string; city: string | null };

const pipeline: Array<keyof typeof competitionStatuses> = [
  "offen",
  "pruefung",
  "bewerbung_vorbereiten",
  "beworben",
  "rueckmeldung",
  "zusage",
];

const statusClass: Record<keyof typeof competitionStatuses, string> = {
  offen: "bg-zinc-100 text-zinc-700",
  pruefung: "bg-blue-100 text-blue-900",
  bewerbung_vorbereiten: "bg-violet-100 text-violet-900",
  beworben: "bg-amber-100 text-amber-900",
  rueckmeldung: "bg-orange-100 text-orange-900",
  rueckmeldung_eingegangen: "bg-blue-100 text-blue-900",
  zusage: "bg-lime-100 text-lime-900",
  absage: "bg-red-100 text-red-900",
  zurueckgezogen: "bg-zinc-100 text-zinc-700",
};

function dateLabel(value: string | null | undefined) {
  if (!value) return "Noch offen";
  const date = value.slice(0, 10).split("-").reverse().join(".");
  return date || "Noch offen";
}

export default function CompetitionAkte({
  competition,
  organizer,
  venue,
  children,
}: {
  competition: Competition;
  organizer?: Contact;
  venue?: Contact;
  children: ReactNode;
}) {
  const currentIndex = pipeline.indexOf(competition.status);
  const isClosed = competition.status === "absage" || competition.status === "zurueckgezogen";

  return (
    <div className="space-y-5 sm:space-y-6">
      <section className="overflow-hidden rounded-[1.7rem] bg-white shadow-sm ring-1 ring-black/5">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="p-6 sm:p-8">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-400">Wettbewerbsakte · {competition.edition}</p>
            <h1 className="mt-2 max-w-3xl text-3xl font-black tracking-tight sm:text-4xl">{competition.name}</h1>
            <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold text-zinc-600">
              {organizer && <span className="rounded-full bg-[#fbf7ef] px-3 py-1.5">🏛 {organizer.name}</span>}
              {venue && <span className="rounded-full bg-[#fbf7ef] px-3 py-1.5">📍 {venue.name}{venue.city ? ` · ${venue.city}` : ""}</span>}
              {competition.program && <span className="rounded-full bg-[#fbf7ef] px-3 py-1.5">🎭 {competition.program}</span>}
            </div>
          </div>
          <aside className="border-t border-black/5 bg-[#fbf7ef] p-6 lg:border-l lg:border-t-0 sm:p-8">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">Nächste wichtige Frist</p>
            <p className="mt-2 text-2xl font-black">{dateLabel(competition.deadline)}</p>
            <p className="mt-1 text-sm font-semibold text-zinc-600">Bewerbungsfrist</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {competition.announcement_url && /^https?:\/\//i.test(competition.announcement_url) && (
                <a className="rounded-full bg-zinc-950 px-4 py-2 text-sm font-black text-white transition hover:bg-zinc-800" href={competition.announcement_url} target="_blank" rel="noopener noreferrer">
                  Ausschreibung ↗
                </a>
              )}
              {competition.status === "zusage" && <span className="rounded-full bg-lime-100 px-4 py-2 text-sm font-black text-lime-900">Zusage · später als Show anlegen</span>}
            </div>
          </aside>
        </div>
      </section>

      <section className="rounded-[1.7rem] bg-white p-5 shadow-sm ring-1 ring-black/5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">Workflow</p>
            <h2 className="mt-1 text-lg font-black">Wo steht die Bewerbung?</h2>
          </div>
          <span className={`rounded-full px-3 py-1.5 text-xs font-black ${statusClass[competition.status]}`}>{competitionStatuses[competition.status]}</span>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {pipeline.map((status, index) => {
            const active = status === competition.status;
            const done = !isClosed && currentIndex >= 0 && index < currentIndex;
            return (
              <div key={status} className={`rounded-xl px-3 py-3 text-center text-xs font-black ${active ? "bg-lime-300 text-zinc-950" : done ? "bg-lime-100 text-lime-900" : "bg-zinc-50 text-zinc-400"}`}>
                {index + 1} · {competitionStatuses[status]}
              </div>
            );
          })}
        </div>
      </section>

      {children}

    </div>
  );
}
