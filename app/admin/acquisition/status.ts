export function isCompletedStatus(status?: string | null) {
  const value = String(status || "").trim().toLowerCase();

  return (
    value.includes("abgesagt") ||
    value.includes("gebucht") ||
    value.includes("abgeschlossen") ||
    value.includes("archiviert") ||
    value.includes("archiv") ||
    value === "keine rückmeldung"
  );
}

const sonjaEmail = "kontakt@sonja-gruendemann.de";

export function isFollowUpContactEmail(mail: {
  direction: string | null;
  status: string | null;
  subject?: string | null;
  from_email?: string | null;
  to_emails?: string[] | null;
}) {
  if (mail.direction !== "incoming") {
    const recipients = mail.to_emails ?? [];
    const onlyToSonja = recipients.length > 0 &&
      recipients.every(address => address.trim().toLowerCase() === sonjaEmail);
    return mail.status === "sent" && !onlyToSonja;
  }

  if (mail.from_email?.trim().toLowerCase() === sonjaEmail) return false;

  // Abwesenheitsnotizen und automatische Antworten erledigen keine Wiedervorlage.
  return !/^(?:automatische antwort|automated reply|auto(?:matic)?[ -]?reply|abwesenheitsnotiz|out of office)(?=[:\s–-]|$)/i.test(
    mail.subject?.trim() ?? ""
  );
}