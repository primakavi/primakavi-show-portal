import { supabaseAdmin } from "@/app/lib/supabaseAdmin";

export async function advanceAcquisitionStatus(id: string, status: "Kontaktiert" | "Rückmeldung") {
  const earlyStatuses = ["Neu", "Vorqualifiziert", "Insta"];
  const previousStatuses = status === "Kontaktiert"
    ? earlyStatuses
    : [...earlyStatuses, "Kontaktiert", "Follow-up 1", "Follow-up 2", "Follow-up 3+"];

  const { error } = await supabaseAdmin.from("acquisition")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id).is("archived_at", null).in("status", previousStatuses);

  if (error) console.error("Akquise-Status konnte nicht aktualisiert werden:", error.message);
  return !error;
}
