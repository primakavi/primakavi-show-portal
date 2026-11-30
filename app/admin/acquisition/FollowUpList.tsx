import FollowUpTable from "./FollowUpTable";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";
import { applicationsPath } from "./applications/competition";
import { isCompletedStatus } from "./status";

type Acquisition = {
  id: string;
  archived_at: string | null;
  status: string | null;
  next_follow_up_at: string | null;
  next_step: string | null;
  venue: { name: string; city: string | null }[];
  organizer: { name: string; city: string | null }[];
};

export default async function FollowUpList({
  acquisition,
  hasHistoryError,
}: {
  acquisition: Acquisition[];
  hasHistoryError: boolean;
}) {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const { data: competitions, error: competitionError } = await supabaseAdmin
    .from("competition_applications")
    .select("id,name,edition,follow_up_at,next_step")
    .in("status", ["offen", "beworben"])
    .not("follow_up_at", "is", null);

  const acquisitionReminders = acquisition.flatMap((item) => {
    const date = item.next_follow_up_at?.slice(0, 10);
    if (!date || item.archived_at || isCompletedStatus(item.status)) return [];
    const target = item.organizer[0] ?? item.venue[0];
    return [{
      date,
      href: `/admin/acquisition/${item.id}`,
      name: target?.name || "Akquise-Vorgang öffnen",
      context: target?.city,
      nextStep: item.next_step,
    }];
  });
  const competitionReminders = (competitions ?? []).map((entry) => ({
    date: (entry.follow_up_at as string).slice(0, 10),
    href: `${applicationsPath}?edit=${entry.id}`,
    name: `${entry.name} · ${entry.edition}`,
    context: "Wettbewerb",
    nextStep: entry.next_step,
  }));
  const reminders = [...acquisitionReminders, ...competitionReminders]
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <section className="space-y-5 text-zinc-950 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1 py-1">
        <h1 className="text-3xl font-bold tracking-tight">Wiedervorlagen</h1>
        <p className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-600">
          {reminders.length} offen
        </p>
      </header>

      {hasHistoryError && (
        <p role="status" className="rounded-2xl bg-amber-100 p-4 text-sm text-amber-950">
          Die Wiedervorlagen-Historie konnte nicht vollständig geladen werden.
          Die Liste zeigt die in den Akquise-Vorgängen gespeicherten Termine.
        </p>
      )}

      {competitionError && (
        <p role="status" className="rounded-2xl bg-amber-100 p-4 text-sm text-amber-950">
          Wettbewerbs-Wiedervorlagen konnten nicht geladen werden.
        </p>
      )}

      <FollowUpTable reminders={reminders} today={today} />
    </section>
  );
}
