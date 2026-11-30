import Link from "next/link";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";
import { applicationsPath } from "./competition";

export default async function CompetitionDeadlines() {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const { data: entries, error } = await supabaseAdmin.from("competition_applications")
    .select("id, name, edition, deadline")
    .eq("status", "offen")
    .gte("deadline", today)
    .order("deadline").limit(3);

  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-black/5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black">Wettbewerbsfristen</h2>
        <Link className="text-sm font-bold underline" href={applicationsPath}>Wettbewerbe entdecken</Link>
      </div>
      {entries?.length ? (
        <ul className="mt-2 divide-y divide-black/5">
          {entries.map((entry) => (
            <li key={entry.id}>
              <Link className="flex justify-between gap-3 py-2 text-sm hover:underline" href={`${applicationsPath}?edit=${entry.id}`}>
                <span>{entry.name} · {entry.edition}</span>
                <time className="whitespace-nowrap font-bold" dateTime={entry.deadline}>{entry.deadline.split("-").reverse().join(".")}</time>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-zinc-600">
          {error ? "Wettbewerbsfristen konnten nicht geladen werden." : "Keine bevorstehenden Bewerbungsfristen eingetragen."}
        </p>
      )}
    </section>
  );
}
