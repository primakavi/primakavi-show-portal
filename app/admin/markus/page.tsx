import { getMarkusShowIds, getMarkusShows } from "@/app/lib/markus-shows";
import { revalidatePath } from "next/cache";
import { createClient } from "@/app/lib/supabase/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";
import MarkusClient from "./MarkusClient";

const markusShowFields = [
  "accommodation_address", "accommodation_booked", "accommodation_booking_ref", "accommodation_buyout",
  "accommodation_checkin", "accommodation_checkout", "accommodation_hotel_name", "accommodation_notes",
  "accommodation_status", "accommodation_type", "arrival_time", "backstage_mirror_available",
  "backstage_mirror_status", "backstage_no_room", "backstage_notes", "backstage_room_available",
  "backstage_seating_available", "backstage_seating_status", "backstage_status", "backstage_table_available",
  "backstage_table_status", "catering_details", "catering_status", "catering_structured_status",
  "city", "entry_time", "epiano_available", "epiano_status",
  "id", "internal_status", "loading_zone_available", "markus_notes",
  "no_parking_available", "parking_available", "parking_details", "piano_notes",
  "piano_type", "program", "public_transport_recommended", "schedule_notes",
  "setup_time", "show_date", "soundcheck_time", "start_time",
  "tech_contact", "tech_epiano_model", "tech_lights_available", "tech_lights_status",
  "tech_notes", "tech_phone", "tech_piano_model", "tech_piano_status",
  "tech_sound_available", "tech_sound_status", "travel_mode", "travel_notes",
  "travel_planning_status", "travel_required", "travel_requirement", "travel_status",
  "travel_type", "venue", "venue_access_details", "venue_address",
] as const;

type PersonalEntry = { show_id: string; entry_id: string; content: string; done: boolean };
type PersonalChange =
  | { kind: "save" | "import"; entries: PersonalEntry[] }
  | { kind: "rename"; showId: string; entryId: string; content: string }
  | { kind: "toggle" | "delete"; showId: string; entryId: string; done?: boolean };

export default async function AdminMarkusPage() {
  const user = await assertMarkusOrAdmin();
  const [
    showsResult,
    { data: absences, error: absencesError },
  ] = await Promise.all([
    getMarkusShows((ids) => supabaseAdmin.schema("booking").from("shows").select("*").in("id", ids))
      .then((shows) => ({ shows, error: null }), (error: Error) => ({ shows: [], error })),

    supabaseAdmin
      .schema("booking")
      .from("artist_unavailability")
      .select("id,person,start_date,end_date,reason,note")
      .eq("person", "markus")
      .order("start_date", { ascending: true }),
  ]);

  const { shows, error } = showsResult;
  if (error || absencesError) {
    return (
      <div className="px-6 py-8">
        <div className="mx-auto max-w-[1120px] rounded-[2rem] bg-white p-8 text-red-600 shadow-sm ring-1 ring-black/5">
          Markus-Ansicht konnte nicht geladen werden:{" "}
          {error?.message || absencesError?.message}
        </div>
      </div>
    );
  }

  const visibleShows = shows.sort((a, b) => (a.show_date ?? "").localeCompare(b.show_date ?? "")).filter((show) => {
    return (
      show.internal_status !== "archiv" &&
      show.internal_status !== "archiviert" &&
      show.internal_status !== "abgeschlossen" &&
      show.internal_status !== "option"
    );
  });

  const travelLegsByShow = new Map<string, Record<string, unknown>[]>();
  let travelLegsUnavailable = false;
  if (visibleShows.length) {
    const { data: legs, error: legsError } = await supabaseAdmin.schema("booking")
      .from("show_travel_legs")
      .select("show_id, direction, transport_type, booked, from_place, to_place, departure_at, arrival_at, booking_info, driver_name, meeting_point, meeting_time, pickup_contact, pickup_phone, parking_status, loading_zone_status, notes")
      .in("show_id", visibleShows.map((show) => show.id))
      .order("sort_order");

    travelLegsUnavailable = Boolean(legsError);
    if (legsError) console.error("Markus: Reiseetappen laden", legsError);
    for (const leg of legs ?? []) {
      const existing = travelLegsByShow.get(leg.show_id);
      if (existing) existing.push(leg);
      else travelLegsByShow.set(leg.show_id, [leg]);
    }
  }

  const markusShows = visibleShows.map((show) => ({
    ...Object.fromEntries(markusShowFields.map((field) => [field, show[field]])),
    travel_legs: travelLegsByShow.get(show.id) ?? [],
  }));

  const { data: personalEntries, error: personalError } = await supabaseAdmin
    .from("markus_personal_entries")
    .select("show_id, entry_id, content, done")
    .eq("user_id", user.id)
    .order("created_at").order("entry_id");

  return (
    <>
      {travelLegsUnavailable && <p role="alert">Reiseetappen konnten nicht geladen werden.</p>}
      <MarkusClient
      shows={markusShows}
      personalAccountId={user.id}
      personalEntries={personalEntries ?? []}
      personalAvailable={!personalError}
      savePersonalAction={savePersonalAction}
      absences={absences ?? []}
      createAbsenceAction={createMarkusAbsenceAction}
      deleteAbsenceAction={deleteMarkusAbsenceAction}
      />
    </>
  );
}

async function assertMarkusOrAdmin() {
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

  if (!["admin", "markus"].includes(String(profile?.role || "").toLowerCase())) {
    throw new Error("Keine Berechtigung für die Markus-Ansicht.");
  }

  return user;
}

async function savePersonalAction(change: PersonalChange) {
  "use server";

  const user = await assertMarkusOrAdmin();
  const table = supabaseAdmin.from("markus_personal_entries");
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const validEntryId = (id: unknown) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id);
  const entries = "entries" in change ? change.entries : null;
  const showIds = entries ? [...new Set(entries.map((entry) => entry.show_id))] : ["showId" in change ? change.showId : ""];
  if (!showIds.length || showIds.some((id) => !uuid.test(id))) return false;

  const allowedShowIds = await getMarkusShowIds(showIds).catch(() => null);
  if (!allowedShowIds || allowedShowIds.size !== showIds.length) return false;

  if ("entries" in change) {
    if (change.kind === "save" && change.entries.length !== 1) return false;
    if (change.entries.some((entry) =>
      !validEntryId(entry.entry_id) || typeof entry.content !== "string" ||
      entry.content.length > 20000 || typeof entry.done !== "boolean"
    )) return false;
    const { data, error } = await table.upsert(change.entries.map((entry) => ({
      user_id: user.id, show_id: entry.show_id, entry_id: entry.entry_id,
      content: entry.content, done: entry.done,
    })), { onConflict: "user_id,show_id,entry_id", ignoreDuplicates: change.kind === "import" })
      .select("show_id, entry_id, content, done");
    return error ? false : (data ?? []);
  }

  if (!validEntryId(change.entryId) || change.entryId === "note") return false;
  if (change.kind === "rename") {
    if (typeof change.content !== "string" || !change.content.trim() || change.content.length > 20000) return false;
    const { data, error } = await table.update({ content: change.content.trim() })
      .eq("user_id", user.id).eq("show_id", change.showId).eq("entry_id", change.entryId)
      .select("entry_id").maybeSingle();
    return !error && Boolean(data);
  }
  const operation = change.kind === "delete" ? table.delete() : table.update({ done: change.done === true });
  const { error } = await operation.eq("user_id", user.id)
    .eq("show_id", change.showId).eq("entry_id", change.entryId);
  return !error;
}

async function createMarkusAbsenceAction(formData: FormData) {
  "use server";

  const user = await assertMarkusOrAdmin();
  const startDate = String(formData.get("start_date") || "");
  const endDate = String(formData.get("end_date") || "");
  const reason = String(formData.get("reason") || "").trim() || null;
  const note = String(formData.get("note") || "").trim() || null;

  if (!startDate || !endDate || endDate < startDate) {
    throw new Error("Bitte einen gültigen Zeitraum wählen.");
  }

  const { error } = await supabaseAdmin.rpc("create_artist_unavailability_once", {
    p_person: "markus",
    p_start_date: startDate,
    p_end_date: endDate,
    p_reason: reason,
    p_note: note,
    p_created_by: user.id,
  });

  if (error) throw new Error(error.message);

  revalidatePath("/admin/markus");
  revalidatePath("/admin");
}

async function deleteMarkusAbsenceAction(formData: FormData) {
  "use server";

  await assertMarkusOrAdmin();

  const absenceId = String(formData.get("absence_id") || "");
  if (!absenceId) return;

  const { error } = await supabaseAdmin
    .schema("booking")
    .from("artist_unavailability")
    .delete()
    .eq("id", absenceId)
    .eq("person", "markus");

  if (error) throw new Error(error.message);

  revalidatePath("/admin/markus");
  revalidatePath("/admin");
}
