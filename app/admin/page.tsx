import { loadShowPaymentTotals } from "@/app/lib/show-payments";
import { berlinToday, showBilling } from "@/app/lib/show-closure";
import CompetitionDeadlines from "./acquisition/applications/CompetitionDeadlines";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createClient } from "@/app/lib/supabase/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";
import BookingCalendar from "@/components/BookingCalendar";

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let role: string | null = null;

  if (user?.id) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    role = profile?.role || null;
  }

  const isAdmin = role === "admin";

  const sonjaCalendarToken = process.env.SONJA_CALENDAR_TOKEN;
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");

  const sonjaCalendarUrl =
    isAdmin && sonjaCalendarToken
      ? `${appUrl.replace(/^https?:\/\//, "webcal://").replace(/\/$/, "")}/api/calendar/sonja/${sonjaCalendarToken}`
      : undefined;

  const today = berlinToday();

  const [
    { data: showsRaw, error: showsError },
    { data: acquisitionRaw, error: acquisitionError },
    { data: venuesRaw, error: venuesError },
    { data: organizersRaw, error: organizersError },
    { data: absencesRaw, error: absencesError },
  ] = await Promise.all([
    supabaseAdmin
      .schema("booking")
      .from("shows")
      .select(`
        id,
        venue_id,
        venue,
        city,
        program,
        show_date,
        internal_status,
        billing_status,
        historical_only,
        invoice_sent,
        invoice_amount,
        is_self_organized,
        self_organized_ticketing,
        settlement_confirmed,
        settlement_total_amount,
        fee_model,
        fee_base_amount,
        follow_up_date,
        markus_included
      `)
      .order("show_date", { ascending: true, nullsFirst: false }),

    supabaseAdmin
      .from("acquisition")
      .select(`
        id,
        venue_id,
        organizer_id,
        program,
        status,
        priority,
        last_contact_at,
        next_follow_up_at,
        next_step,
        archived_at
      `)
      .order("next_follow_up_at", { ascending: true, nullsFirst: false }),

    supabaseAdmin
      .from("venues")
      .select(`
        id,
        name,
        city
      `)
      .order("name", { ascending: true }),

    supabaseAdmin.from("organizers").select("id, name, city"),

    supabaseAdmin
      .schema("booking")
      .from("artist_unavailability")
      .select("id,person,start_date,end_date,reason,note")
      .order("start_date", { ascending: true }),
  ]);

  if (showsError) throw new Error(showsError.message);
  if (acquisitionError) throw new Error(acquisitionError.message);
  if (venuesError) throw new Error(venuesError.message);
  if (organizersError) throw new Error(organizersError.message);
  if (absencesError) throw new Error(absencesError.message);

  const pastInvoiced = (showsRaw ?? []).filter((show) =>
    (show.invoice_sent || show.is_self_organized) && show.show_date && (show.show_date < today || ["gespielt", "abgeschlossen"].includes(show.internal_status)) &&
    !["abgesagt", "option"].includes(show.internal_status)
  );
  const paidByShow = await loadShowPaymentTotals(pastInvoiced.map((show) => show.id));
  const shows = (showsRaw ?? []).map((show) => {
    const billing = showBilling(show, paidByShow.get(show.id) ?? 0);
    return { ...show, billing_status: billing.exempt ? "nicht_relevant" : billing.payment ? "bezahlt" : "offen" };
  });
  const acquisition = acquisitionRaw || [];
  const venues = venuesRaw || [];
  const absences = absencesRaw || [];

  const venueMap = new Map(
    venues.map((venue: any) => [venue.id, venue])
  );

  const organizerMap = new Map((organizersRaw ?? []).map(organizer => [organizer.id, organizer]));

  const activeAcquisition = acquisition.filter((item: any) => {
    if (item.archived_at) return false;

    const status = String(item.status || "").toLowerCase();

    return ![
      "abgesagt",
      "gebucht",
      "abgeschlossen",
      "archiv",
      "archiviert",
    ].some((value) => status.includes(value));
  });

  const overdueAcquisition = activeAcquisition.filter((item: any) => {
    if (!item.next_follow_up_at) return false;
    return item.next_follow_up_at < today;
  });

  const todayAcquisition = activeAcquisition.filter(
    (item: any) => item.next_follow_up_at === today
  );

  const nextSevenDays = dateOnly(addDays(new Date(), 7));

  const upcomingFollowUps = activeAcquisition
    .filter((item: any) => {
      if (!item.next_follow_up_at) return false;
      return item.next_follow_up_at > today && item.next_follow_up_at <= nextSevenDays;
    })
    .sort((a: any, b: any) =>
      String(a.next_follow_up_at).localeCompare(String(b.next_follow_up_at))
    );

  const dueAcquisition = [...todayAcquisition, ...overdueAcquisition];
  const unlinkedShows = shows.filter((show: any) => !show.venue_id && !show.historical_only);

  const upcomingShows = shows
    .filter((show: any) => show.show_date && show.show_date >= today)
    .slice(0, 12);

  const upcomingCast = upcomingShows.length
    ? await supabaseAdmin.schema("booking").from("show_cast")
        .select("show_id, name")
        .in("show_id", upcomingShows.map((show) => show.id))
    : null;

  const markusShowIds = new Set(
    (upcomingCast?.data ?? [])
      .filter(({ name }) => /markus schell/i.test(name ?? ""))
      .map(({ show_id }) => show_id)
  );

  const attentionItems = buildAttentionItems(shows, activeAcquisition, today).slice(0, 5);

  return (
    <div className="space-y-5 text-zinc-950 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1 py-1">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-600">
          {formatLongDate(new Date())}
        </p>
      </header>

      <div className="grid gap-6 xl:grid-cols-2">
        <DashboardCard
          title="Nächste Shows"
          icon="📅"
          action={
            <Link
              href="/admin/shows"
              className="text-sm font-black text-zinc-700 underline underline-offset-4"
            >
              Alle Shows →
            </Link>
          }
        >
          {upcomingShows.length ? (
            <div className="relative min-h-0 grow">
              <div role="region" aria-label="Kommende Shows" tabIndex={0} className="max-h-96 overflow-auto xl:absolute xl:inset-0 xl:max-h-none">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b bg-white border-black/5 text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">
                    <tr>
                      <th className="pb-3 pr-4">Datum</th>
                      <th className="pb-3 pr-4">Location</th>
                      <th className="pb-3 pr-4">Programm</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-zinc-100">
                    {upcomingShows.map((show: any) => (
                    <tr
                      key={show.id}
                      className="group transition hover:bg-[#fbf7ef]"
                    >
                      <td className="p-0 font-bold text-zinc-700">
                        <Link
                          href={`/admin/shows/${show.id}`}
                          className="block h-full py-3 pr-4"
                        >
                          {formatDate(show.show_date)}
                        </Link>
                      </td>

                      <td className="p-0">
                        <Link
                          href={`/admin/shows/${show.id}`}
                          className="block h-full py-3 pr-4"
                        >
                          <p className="font-black text-zinc-950">
                            {show.venue || "Location offen"}
                          </p>
                          {show.city && (
                            <p className="mt-0.5 text-xs font-semibold text-zinc-400">
                              {show.city}
                            </p>
                          )}
                        </Link>
                      </td>

                      <td className="p-0 font-semibold text-zinc-700">
                        <Link
                          href={`/admin/shows/${show.id}`}
                          className="block h-full py-3 pr-4"
                        >
                          {show.program || "–"}
                          <span className="mt-0.5 block text-xs font-medium text-zinc-600">
                            {show.markus_included === true || markusShowIds.has(show.id)
                              ? "Mit Markus"
                              : upcomingCast?.error ? "Besetzung nicht verfügbar" : "Solo"}
                          </span>
                        </Link>
                      </td>

                    </tr>
                  ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <EmptyState text="Keine kommenden Shows eingetragen." />
          )}
        </DashboardCard>

        <DashboardCard
          title="Kalender"
          icon="📅"
        >
          <BookingCalendar
            shows={shows}
            absences={absences}
            canEditSonja={isAdmin}
            canEditMarkus={isAdmin}
            createAction={isAdmin ? createAbsenceAction : undefined}
            deleteAction={isAdmin ? deleteAbsenceAction : undefined}
            sonjaCalendarUrl={sonjaCalendarUrl}
          />
        </DashboardCard>

        <DashboardCard
          title="Akquise-Wiedervorlagen"
          icon="⏰"
          action={
            <Link
              href="/admin/acquisition/follow-ups"
              className="text-sm font-black text-zinc-700 underline underline-offset-4"
            >
              Alle Wiedervorlagen →
            </Link>
          }
        >
          <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-zinc-600">
            <span>{todayAcquisition.length} heute fällig</span>
            <span className={overdueAcquisition.length ? "text-red-700" : undefined}>
              {overdueAcquisition.length} überfällig
            </span>
            <span>{upcomingFollowUps.length} in den nächsten 7 Tagen</span>
          </p>
          {dueAcquisition.length > 0 && (
            <FollowUpList items={dueAcquisition.slice(0, 3)} venueMap={venueMap} organizerMap={organizerMap} today={today} />
          )}
        </DashboardCard>

        <DashboardCard
          title="Aufmerksamkeit"
          icon="⚠️"
          badge={String(attentionItems.length)}
        >
          {attentionItems.length ? (
            <div className="divide-y divide-zinc-100">
              {attentionItems.map((item, index) => (
                <Link
                  key={`${item.href}-${index}`}
                  href={item.href}
                  className="flex items-center justify-between gap-4 py-3 text-sm transition hover:opacity-70"
                >
                  <span className="font-bold text-zinc-800">
                    {item.label}
                  </span>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ${
                      item.critical
                        ? "bg-red-50 text-red-500"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {item.meta}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-emerald-50 px-5 py-4 text-sm font-black text-emerald-700">
              ✓ Gerade nichts Dringendes.
            </div>
          )}
        </DashboardCard>
      </div>

      <CompetitionDeadlines />

      {isAdmin && unlinkedShows.length > 0 && (
        <details className="mt-2 rounded-[1.3rem] bg-white px-5 py-4 shadow-sm ring-1 ring-black/5">
          <summary className="cursor-pointer text-sm font-black text-zinc-700">
            🔗 Datenpflege · {unlinkedShows.length} {unlinkedShows.length === 1 ? "Show" : "Shows"} ohne Location
          </summary>
          <div className="mt-4 space-y-3">
            {unlinkedShows.slice(0, 6).map((show: any) => (
              <form
                key={show.id}
                action={linkShowToVenueAction}
                className="grid gap-3 rounded-xl bg-[#fbf7ef] p-3 md:grid-cols-[1fr_1.2fr_auto] md:items-center"
              >
                <input type="hidden" name="show_id" value={show.id} />
                <div>
                  <p className="text-xs font-black text-zinc-800">
                    {formatDate(show.show_date)} · {show.venue || "Location offen"}
                  </p>
                  {show.city && <p className="text-[10px] font-bold text-zinc-400">{show.city}</p>}
                </div>
                <select
                  name="venue_id"
                  required
                  defaultValue=""
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700"
                >
                  <option value="" disabled>Location auswählen …</option>
                  {venues.map((venue: any) => (
                    <option key={venue.id} value={venue.id}>
                      {venue.name}{venue.city ? ` · ${venue.city}` : ""}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-zinc-950 px-4 text-xs font-black text-white"
                >
                  Verknüpfen
                </button>
              </form>
            ))}
          </div>
        </details>
      )}

    </div>
  );
}

async function createAbsenceAction(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.id) throw new Error("Nicht angemeldet.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    throw new Error("Keine Berechtigung.");
  }

  const person = String(formData.get("person") || "");
  const startDate = String(formData.get("start_date") || "");
  const endDate = String(formData.get("end_date") || "");
  const reason = String(formData.get("reason") || "").trim() || null;
  const note = String(formData.get("note") || "").trim() || null;

  if (!["sonja", "markus"].includes(person)) {
    throw new Error("Ungültige Person.");
  }
  if (!startDate || !endDate || endDate < startDate) {
    throw new Error("Bitte einen gültigen Zeitraum wählen.");
  }

  const { error } = await supabaseAdmin.rpc("create_artist_unavailability_once", {
    p_person: person,
    p_start_date: startDate,
    p_end_date: endDate,
    p_reason: reason,
    p_note: note,
    p_created_by: user.id,
  });

  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/admin/markus");
}

async function deleteAbsenceAction(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.id) throw new Error("Nicht angemeldet.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    throw new Error("Keine Berechtigung.");
  }

  const absenceId = String(formData.get("absence_id") || "");
  if (!absenceId) return;

  const { error } = await supabaseAdmin
    .schema("booking")
    .from("artist_unavailability")
    .delete()
    .eq("id", absenceId);

  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/admin/markus");
}

async function linkShowToVenueAction(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.id) {
    throw new Error("Nicht angemeldet.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    throw new Error("Keine Berechtigung für die Location-Zuordnung.");
  }

  const showId = String(formData.get("show_id") || "");
  const venueId = String(formData.get("venue_id") || "");

  if (!showId || !venueId) {
    throw new Error("Show oder Location fehlt.");
  }

  const { error } = await supabaseAdmin
    .schema("booking")
    .from("shows")
    .update({
      venue_id: venueId,
    })
    .eq("id", showId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/shows");
  revalidatePath(`/admin/shows/${showId}`);
}

function DashboardCard({
  title,
  icon,
  action,
  badge,
  children,
}: {
  title: string;
  icon: string;
  action?: React.ReactNode;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-[1.7rem] bg-white p-6 shadow-lg shadow-black/[0.03] ring-1 ring-black/5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{icon}</span>
          <h2 className="text-xl font-black tracking-tight text-zinc-950">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {badge && (
            <span className="rounded-full bg-[#fbf7ef] px-3 py-1.5 text-xs font-black text-zinc-600 ring-1 ring-black/5">
              {badge}
            </span>
          )}
          {action}
        </div>
      </div>

      {children}
    </section>
  );
}

function ShowStatusBadge({ status }: { status?: string | null }) {
  const normalized = String(status || "").toLowerCase();

  if (
    normalized === "fertig" ||
    normalized === "abgeschlossen"
  ) {
    return (
      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-700">
        bestätigt
      </span>
    );
  }

  if (normalized === "option" || normalized === "in_arbeit") {
    return (
      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-700">
        in Planung
      </span>
    );
  }

  if (normalized === "abgesagt") {
    return (
      <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-black text-red-600">
        abgesagt
      </span>
    );
  }

  return (
    <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-black text-zinc-600">
      {status || "offen"}
    </span>
  );
}

function AcquisitionStatusBadge({ status }: { status?: string | null }) {
  const normalized = String(status || "").toLowerCase();

  if (normalized.includes("neu")) {
    return (
      <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-700">
        neu
      </span>
    );
  }

  if (
    normalized.includes("interesse") ||
    normalized.includes("positiv")
  ) {
    return (
      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-700">
        {status}
      </span>
    );
  }

  return (
    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-700">
      {status || "offen"}
    </span>
  );
}

function FollowUpList({
  items,
  venueMap,
  organizerMap,
  today,
}: {
  items: any[];
  venueMap: Map<any, any>;
  organizerMap: Map<string, { name: string | null; city: string | null }>;
  today: string;
}) {
  return (
    <div className="divide-y divide-zinc-100 rounded-[1.15rem] ring-1 ring-black/5">
    {items.map((item: any) => {
      const target = item.organizer_id
        ? organizerMap.get(item.organizer_id)
        : venueMap.get(item.venue_id);
      const isOverdue =
        item.next_follow_up_at && item.next_follow_up_at < today;

      return (
        <Link
          key={item.id}
          href={`/admin/acquisition/${item.id}`}
          className="grid gap-2 px-4 py-3 transition hover:bg-[#fbf7ef] sm:grid-cols-[1.15fr_1fr_auto] sm:items-center"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-black text-zinc-950">
              {target?.name || (item.organizer_id ? "Veranstalter" : "Location")}
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold text-zinc-400">
              {[target?.city, item.program].filter(Boolean).join(" · ") || "–"}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.12em] text-zinc-400">
              Nächster Schritt
            </p>
            <p className="mt-0.5 truncate text-sm font-bold text-zinc-700">
              {item.next_step || "Nachfassen"}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:justify-end">
            <span
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-black ${
                isOverdue
                  ? "bg-red-50 text-red-500"
                  : item.next_follow_up_at === today
                    ? "bg-amber-100 text-amber-700"
                    : "bg-zinc-100 text-zinc-600"
              }`}
            >
              {formatDate(item.next_follow_up_at)}
            </span>
            <span className="text-zinc-300">→</span>
          </div>
        </Link>
      );
    })}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-[1.3rem] bg-[#fbf7ef] px-5 py-5 text-sm font-bold text-zinc-500 ring-1 ring-black/5">
      {text}
    </div>
  );
}

function buildAttentionItems(
  shows: any[],
  acquisition: any[],
  today: string
) {
  const items: {
    label: string;
    meta: string;
    href: string;
    critical?: boolean;
  }[] = [];

  for (const show of shows) {
    if (show.historical_only) continue;
    if (
      show.show_date &&
      show.show_date < today &&
      !["abgesagt", "option"].includes(show.internal_status) &&
      !["bezahlt", "nicht_relevant"].includes(
        String(show.billing_status || "").toLowerCase()
      )
    ) {
      items.push({
        label: `Nachbereitung: ${show.venue || "Show"}`,
        meta: "Abrechnung offen",
        href: `/admin/shows/${show.id}`,
        critical: true,
      });
    }
  }

  for (const item of acquisition) {
    if (item.next_follow_up_at && item.next_follow_up_at <= today) {
      items.push({
        label: `Akquise nachfassen`,
        meta:
          item.next_follow_up_at < today
            ? "überfällig"
            : "heute",
        href: `/admin/acquisition/${item.id}`,
        critical: item.next_follow_up_at < today,
      });
    }
  }

  return items.sort((a, b) => Number(Boolean(b.critical)) - Number(Boolean(a.critical)));
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function dateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(date?: string | null) {
  if (!date) return "–";

  const clean = String(date).slice(0, 10);
  const [year, month, day] = clean.split("-");

  if (!year || !month || !day) return date;

  return `${day}.${month}.${year}`;
}

function formatLongDate(date: Date) {
  return date.toLocaleDateString("de-DE", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
