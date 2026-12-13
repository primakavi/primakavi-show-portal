import Link from "next/link";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";
import TransferButton from "./TransferButton";
import CompetitionForm from "./CompetitionForm";
import CompetitionAkte from "./CompetitionAkte";
import { applicationsPath, competitionStatuses, type Competition } from "./competition";

const statusStyles = {
  offen: "bg-zinc-100 text-zinc-700",
  pruefung: "bg-blue-100 text-blue-900",
  bewerbung_vorbereiten: "bg-violet-100 text-violet-900",
  beworben: "bg-amber-100 text-amber-900",
  rueckmeldung: "bg-orange-100 text-orange-900",
  rueckmeldung_eingegangen: "bg-blue-100 text-blue-900",
  zusage: "bg-lime-100 text-lime-900",
  absage: "bg-red-100 text-red-900",
  zurueckgezogen: "bg-zinc-100 text-zinc-700",
} satisfies Record<Competition["status"], string>;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; q?: string; status?: string; new?: string; returnTo?: string; venue?: string; organizer?: string }>;
}) {
  const { edit, q, status, new: create, returnTo, venue, organizer } = await searchParams;
  const [competitions, organizers, venues] = await Promise.all([
    supabaseAdmin.from("competition_applications").select("*")
      .order("deadline", { nullsFirst: false }).order("name"),
    supabaseAdmin.from("organizers").select("id, name, city").order("name"),
    supabaseAdmin.from("venues").select("id, name, city").order("name"),
  ]);

  if (competitions.error || organizers.error || venues.error) {
    console.error("Wettbewerbe laden:", competitions.error, organizers.error, venues.error);
    return <p role="alert">Wettbewerbe und Kontakte konnten nicht geladen werden.</p>;
  }

  const entries = competitions.data as Competition[];
  const search = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const query = search.toLowerCase();
  const statusFilter = typeof status === "string" && Object.hasOwn(competitionStatuses, status) ? status : "";
  const organizerNames = new Map<string, string>(organizers.data.map(({ id, name }) => [id, name]));
  const venueNames = new Map<string, string>(venues.data.map(({ id, name }) => [id, name]));
  const visibleEntries = entries.filter((entry) =>
    (!statusFilter || entry.status === statusFilter) &&
    [
      entry.name,
      entry.edition,
      organizerNames.get(entry.organizer_id ?? ""),
      venueNames.get(entry.venue_id ?? ""),
    ].join(" ").toLowerCase().includes(query)
  );
  const selected = entries.find((entry) => entry.id === edit);
  const creating = create === "1";
  const previousPage = typeof returnTo === "string" &&
    /^\/admin(?:\/[^?#\\]*)?(?:\?[^#]*)?$/.test(returnTo)
    ? returnTo : null;
  const filters = new URLSearchParams();
  if (previousPage) filters.set("returnTo", previousPage);
  const resetHref = filters.size ? `${applicationsPath}?${filters}` : applicationsPath;
  if (search) filters.set("q", search);
  if (statusFilter) filters.set("status", statusFilter);
  const overviewHref = filters.size ? `${applicationsPath}?${filters}` : applicationsPath;

  function formHref(key: "new" | "edit", value: string) {
    const params = new URLSearchParams(filters);
    params.set(key, value);
    return `${applicationsPath}?${params}`;
  }

  const backClass = "rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-bold shadow-sm transition hover:bg-[#f8f3e9]";
  if (creating || selected) {
    const formUrl = formHref(selected ? "edit" : "new", selected?.id ?? "1");
    const announcement = selected?.announcement_url?.trim();
    const selectedOrganizer = selected?.organizer_id ? organizers.data.find((contact) => contact.id === selected.organizer_id) : undefined;
    const selectedVenue = selected?.venue_id ? venues.data.find((contact) => contact.id === selected.venue_id) : undefined;
    const { data: competitionFiles } = selected
      ? await supabaseAdmin.from("competition_files").select("id,file_name,file_size,storage_path").eq("competition_id", selected.id).order("created_at", { ascending: false })
      : { data: [] };
    const files = await Promise.all((competitionFiles ?? []).map(async (file) => {
      const { data: signed } = await supabaseAdmin.storage.from("booking-artist-files").createSignedUrl(file.storage_path, 60 * 60);
      return { id: file.id, file_name: file.file_name, file_size: file.file_size, signed_url: signed?.signedUrl ?? null };
    }));
    return (
      <section className="space-y-5 text-zinc-950 sm:space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 px-1 py-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {selected ? "Wettbewerb bearbeiten" : "Neuer Wettbewerb"}
          </h1>
          <div className="flex flex-wrap gap-2">
            {announcement && /^https?:\/\//i.test(announcement) && (
              <a href={announcement} target="_blank" rel="noopener noreferrer" className={backClass}>Ausschreibung öffnen ↗</a>
            )}
            <Link href={overviewHref} className={backClass}>← Zurück</Link>
          </div>
        </header>
        {selected ? (
          <CompetitionAkte competition={selected} organizer={selectedOrganizer} venue={selectedVenue}>
            <CompetitionForm key={selected.id} competition={selected} organizers={organizers.data} venues={venues.data} formUrl={formUrl} createdVenue={venueNames.has(venue ?? "") ? venue : undefined} createdOrganizer={organizerNames.has(organizer ?? "") ? organizer : undefined} files={files} />
          </CompetitionAkte>
        ) : (
          <CompetitionForm key="new" competition={selected} organizers={organizers.data} venues={venues.data} formUrl={formUrl} createdVenue={venueNames.has(venue ?? "") ? venue : undefined} createdOrganizer={organizerNames.has(organizer ?? "") ? organizer : undefined} />
        )}
      </section>
    );
  }

  return (
    <section className="space-y-5 text-zinc-950 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 px-1 py-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Wettbewerbe</h1>
        <div className="flex flex-wrap gap-2">
          <Link href={previousPage ?? "/admin/acquisition"} className={backClass}>← Zurück</Link>
          <Link href={formHref("new", "1")} className="rounded-full bg-lime-300 px-4 py-2 text-sm font-bold shadow-sm transition hover:bg-lime-400">
            + Neuer Wettbewerb
          </Link>
        </div>
      </header>

      <form action={applicationsPath} className="flex flex-wrap gap-3 rounded-[1.7rem] bg-white p-4 shadow-sm ring-1 ring-black/5">
        {previousPage && <input type="hidden" name="returnTo" value={previousPage} />}
        <input name="q" type="search" defaultValue={search} maxLength={100}
          aria-label="Gespeicherte Wettbewerbe filtern" placeholder="Wettbewerb, Veranstalter, Spielstätte …"
          className="h-12 w-full min-w-0 flex-1 basis-56 rounded-xl bg-[#fbf7ef] px-4 text-sm font-semibold outline-none ring-1 ring-transparent transition focus:bg-white focus:ring-black/10" />
        <select name="status" defaultValue={statusFilter} aria-label="Status"
          className="h-12 rounded-xl bg-[#fbf7ef] px-4 text-sm font-bold">
          <option value="">Alle Status</option>
          {Object.entries(competitionStatuses).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <button className="h-12 rounded-xl bg-[#fbf7ef] px-4 text-sm font-black transition hover:bg-[#f1eadc]">Filtern</button>
        {(search || statusFilter) && (
          <Link href={resetHref} className="inline-flex h-12 items-center rounded-xl border border-black/10 px-4 text-sm font-black transition hover:bg-[#fbf7ef]">
            Reset
          </Link>
        )}
      </form>

      <div className="overflow-x-auto rounded-[1.7rem] bg-white shadow-xl shadow-black/[0.04] ring-1 ring-black/5">
        {visibleEntries.length ? (
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs font-black uppercase tracking-wider text-zinc-600">
              <tr>
                <th scope="col" className="px-5 py-3">Wettbewerb</th>
                <th scope="col" className="px-5 py-3">Bewerbungsfrist</th>
                <th scope="col" className="px-5 py-3">Status</th>
                <th scope="col" className="px-5 py-3">Nächster Schritt</th>
                <th scope="col" className="px-5 py-3">Akquise</th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.map((entry) => {
                const organizer = organizerNames.get(entry.organizer_id ?? "")?.trim();
                const venue = venueNames.get(entry.venue_id ?? "")?.trim();
                return (
                  <tr key={entry.id} className="relative border-t border-black/5 transition hover:bg-[#f8f3e9] focus-within:bg-[#f8f3e9]">
                    <td className="px-5 py-3 font-bold">
                      <Link className="hover:underline focus-visible:underline after:absolute after:inset-0 after:cursor-pointer" href={formHref("edit", entry.id)}>
                        {entry.name} · {entry.edition}
                      </Link>
                      {entry.prize_money && <p className="mt-1 text-xs font-medium text-zinc-600">Preisgelder: {entry.prize_money}</p>}
                      {(organizer || venue) && (
                        <dl className="mt-1 space-y-0.5 text-xs font-normal text-zinc-600">
                          {organizer && (
                            <div>
                              <dt className="inline font-semibold">Veranstalter</dt>{" "}
                              <dd className="inline">{organizer}</dd>
                            </div>
                          )}
                          {venue && (
                            <div>
                              <dt className="inline font-semibold">Spielstätte</dt>{" "}
                              <dd className="inline">{venue}</dd>
                            </div>
                          )}
                        </dl>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {entry.deadline && <time dateTime={entry.deadline}>{entry.deadline.split("-").reverse().join(".")}</time>}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${statusStyles[entry.status]}`}>
                        {competitionStatuses[entry.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3">{entry.next_step}</td>
                    <td className="px-5 py-3">
                      <div className="relative z-10 inline-block">
                        {entry.acquisition_id ? (
                          <Link className="font-bold underline" href={`/admin/acquisition/${entry.acquisition_id}`}>Akquise öffnen</Link>
                        ) : <TransferButton id={entry.id} />}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <p className="p-5 text-sm text-zinc-600">{search || statusFilter ? "Keine passenden Wettbewerbe gefunden." : "Noch keine Wettbewerbe erfasst."}</p>}
      </div>
    </section>
  );
}
