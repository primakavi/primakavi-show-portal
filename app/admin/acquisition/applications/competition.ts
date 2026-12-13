export const competitionStatuses = {
  offen: "Offen",
  pruefung: "Prüfen",
  bewerbung_vorbereiten: "Bewerbung vorbereiten",
  beworben: "Beworben",
  rueckmeldung: "Rückmeldung ausstehend",
  rueckmeldung_eingegangen: "Rückmeldung eingegangen",
  zusage: "Zusage",
  absage: "Absage",
  zurueckgezogen: "Zurückgezogen",
} as const;

export type Competition = {
  id: string;
  acquisition_id: string | null;
  name: string;
  edition: string;
  status: keyof typeof competitionStatuses;
  deadline: string | null;
  follow_up_at: string | null;
  next_step: string | null;
  announcement_url: string | null;
  program: string | null;
  notes: string | null;
  prize_money: string | null;
  possible_dates: string | null;
  submitted_at?: string | null;
  response_at?: string | null;
  organizer_id: string | null;
  venue_id: string | null;
};

export const applicationsPath = "/admin/acquisition/applications";

export function competitionContactReturn(query: unknown, contact?: { field: "venue" | "organizer"; id: string }) {
  const params = new URLSearchParams(typeof query === "string" ? query : "");
  params.delete("venue");
  params.delete("organizer");
  if (contact) params.set(contact.field, contact.id);
  return `${applicationsPath}?${params}`;
}
