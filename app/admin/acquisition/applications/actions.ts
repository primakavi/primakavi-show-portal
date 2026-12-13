"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { supabaseAdmin } from "@/app/lib/supabaseAdmin";
import { applicationsPath, competitionStatuses } from "./competition";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function canManageCompetitions() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { data: profile } = await supabase
    .from("profiles").select("role").eq("id", user.id).maybeSingle();
  return profile?.role === "admin" || profile?.role === "sonja";
}

export async function saveCompetition(_: string, formData: FormData) {
  if (!(await canManageCompetitions())) {
    return "Du hast keine Berechtigung, Bewerbungen zu bearbeiten.";
  }

  const value = (field: string) => String(formData.get(field) ?? "").trim();
  const id = value("id");
  const name = value("name");
  const edition = value("edition");
  const status = value("status");
  const organizerId = value("organizer_id");
  const venueId = value("venue_id");
  const deadline = value("deadline");
  const followUp = value("follow_up_at");
  const url = value("announcement_url");

  if (!name || !edition || name.length > 200 || edition.length > 40) {
    return "Bitte gib einen Wettbewerbsnamen und eine Ausgabe ein.";
  }
  if (!Object.hasOwn(competitionStatuses, status)) return "Bitte wähle einen gültigen Status.";
  if ([id, organizerId, venueId].some((entry) => entry && !uuid.test(entry))) {
    return "Eine ausgewählte Zuordnung ist ungültig.";
  }
  if ([deadline, followUp].some((date) => {
    if (!date) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith("0000")) return true;
    const parsed = new Date(date);
    return !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date;
  })) {
    return "Bitte prüfe Bewerbungsfrist und Wiedervorlage.";
  }
  if (url) {
    try {
      if (!["https:", "http:"].includes(new URL(url).protocol)) return "Bitte gib einen Weblink ein.";
    } catch {
      return "Bitte gib einen vollständigen Weblink ein.";
    }
  }

  const input = {
    name, edition, status,
    deadline: deadline || null,
    follow_up_at: followUp || null,
    next_step: value("next_step") || null,
    announcement_url: url || null,
    program: value("program") || null,
    notes: value("notes") || null,
    prize_money: value("prize_money") || null,
    possible_dates: value("possible_dates") || null,
    submitted_at: value("submitted_at") || null,
    response_at: value("response_at") || null,
    organizer_id: organizerId || null,
    venue_id: venueId || null,
  };
  const table = supabaseAdmin.from("competition_applications");
  const { data, error } = await (id ? table.update(input).eq("id", id) : table.insert(input))
    .select("id").maybeSingle();

  if (error?.code === "23505") return "Diese Wettbewerbsausgabe ist bereits erfasst.";
  if (error || !data) {
    console.error("Wettbewerb speichern:", error);
    return "Die Bewerbung konnte nicht gespeichert werden.";
  }
  const file = formData.get("application_file");
  if (file instanceof File && file.size > 0) {
    if (file.size > 10 * 1024 * 1024) return "Die Datei darf maximal 10 MB groß sein.";
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "bewerbungsunterlage";
    const storagePath = `competitions/${data.id}/${Date.now()}-${safeName}`;
    const bytes = await file.arrayBuffer();
    const { error: uploadError } = await supabaseAdmin.storage.from("booking-artist-files").upload(storagePath, bytes, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (uploadError) {
      console.error("Wettbewerbsdatei hochladen:", uploadError);
      return "Der Wettbewerb wurde gespeichert, aber die Datei konnte nicht hochgeladen werden.";
    }
    const { error: fileError } = await supabaseAdmin.from("competition_files").insert({
      competition_id: data.id,
      file_name: file.name,
      storage_path: storagePath,
      file_size: file.size,
      mime_type: file.type || "application/octet-stream",
    });
    if (fileError) {
      console.error("Wettbewerbsdatei speichern:", fileError);
      return "Der Wettbewerb wurde gespeichert, aber die Datei konnte nicht verknüpft werden.";
    }
  }
  revalidatePath(applicationsPath);
  revalidatePath("/admin/acquisition/follow-ups");
  revalidatePath("/admin");
  revalidatePath("/admin/acquisition");
  return "Gespeichert.";
}

export async function transferCompetition(_: string, formData: FormData) {
  if (!(await canManageCompetitions())) return "Du hast keine Berechtigung für die Übernahme.";
  const id = String(formData.get("id") ?? "");
  if (!uuid.test(id)) return "Der Wettbewerb ist ungültig.";

  const { data, error } = await supabaseAdmin.rpc("transfer_competition_to_acquisition", {
    competition_id: id,
  });
  if (error || typeof data !== "string") {
    console.error("Wettbewerb in Akquise übernehmen:", error);
    return "Die Übernahme konnte nicht gespeichert werden.";
  }

  revalidatePath(applicationsPath);
  revalidatePath("/admin/acquisition");
  revalidatePath("/admin");
  redirect(`/admin/acquisition/${data}`);
}
