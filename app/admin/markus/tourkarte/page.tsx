import { getMarkusShows } from "@/app/lib/markus-shows";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";
import MarkusTourkarteClient from "./MarkusTourkarteClient";

export default async function MarkusTourkartePage() {
  const shows = await getMarkusShows((ids) => supabaseAdmin
    .schema("booking")
    .from("shows")
    .select(`
      id,
      artist,
      program,
      show_date,
      weekday,
      venue,
      city,
      venue_address,
      start_time,
      entry_time,
      arrival_time,
      soundcheck_time,
      schedule,
      schedule_notes,
      piano,
      epiano,
      piano_type,
      epiano_available,
      piano_notes,
      technik,
      tech_notes,
      tech_contact,
      tech_sound_available,
      tech_lights_available,
      parking_available,
      parking_details,
      loading_zone_available,
      latitude,
      longitude
    `)
    .in("id", ids));

  shows.sort((a, b) => (a.show_date ?? "").localeCompare(b.show_date ?? ""));
  return <MarkusTourkarteClient shows={shows} />;
}
