const sources = [
  {
    key: "ingberter-pfanne",
    name: "St. Ingberter Pfanne",
    url: "https://www.st-ingbert.de/kultur-tourismus/kunst-kultur/kleinkunstfestival-st-ingberter-pfanne/",
    edition: /\b(20\d{2}) findet die \d+\. St\. Ingberter Pfanne/gi,
  },
  {
    key: "tuttlinger-kraehe",
    name: "Tuttlinger Krähe",
    url: "https://www.tuttlinger-hallen.de/tickets-fuer-unsere-events/tuttlinger-kraehe/",
    edition: /Tuttlinger Krähe\s*\(vom [^)]{0,80}\b(20\d{2})\)/gi,
  },
  {
    key: "hamburger-comedy-pokal",
    name: "Hamburger Comedy Pokal",
    url: "https://hamburgercomedypokal.de/wettbewerb/",
    edition: /\b(?:Ende|Anfang|Mitte) Januar (20\d{2}) beginnen in Hamburg/gi,
  },
] as const;

type Source = (typeof sources)[number];

function extractEdition(html: string, source: Source) {
  const text = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&auml;|&#228;/gi, "ä")
    .replace(/\s+/g, " ");
  const editions = Array.from(text.matchAll(source.edition), ([, year]) => year);
  return editions.sort().at(-1);
}

async function readSource(source: Source) {
  try {
    const response = await fetch(source.url, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const edition = extractEdition(await response.text(), source);
    if (!edition) return null;

    // The verified PDF applies to this edition only.
    const tuttlingen2027 = source.key === "tuttlinger-kraehe" && edition === "2027";
    return {
      key: source.key,
      name: source.name,
      edition,
      deadline: tuttlingen2027 ? "2026-07-31" : null,
      url: tuttlingen2027
        ? "https://www.tuttlinger-hallen.de/wp-content/uploads/2025/08/Kraehe_Bewerbung_2027.pdf"
        : source.url,
      note: tuttlingen2027 ? "Bewerbungsformular 2027 (PDF)" : "Offizielle Wettbewerbsseite",
    };
  } catch {
    return null;
  }
}

export async function checkCompetitionSources() {
  return Promise.all(sources.map(async (source) => ({
    source,
    result: await readSource(source),
  })));
}

export async function loadCompetitionSource(key: FormDataEntryValue | null) {
  const source = sources.find((item) => item.key === key);
  return source ? readSource(source) : null;
}

export const discoveryUrl = "https://de.wikipedia.org/wiki/Kabarett#Kabarett-_und_Kleinkunstpreise";

export async function discoverCompetitionNames() {
  try {
    const response = await fetch(discoveryUrl, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const html = await response.text();
    const start = html.indexOf('id="Kabarett-_und_Kleinkunstpreise"');
    if (start < 0) return null;
    const section = html.slice(start).split(/<h2\b/i, 1)[0];
    const names = Array.from(section.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi), ([, item]) =>
      item.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&nbsp;/g, " ")
        .trim()
    ).filter((name) => name && name.length <= 200);
    return names.length ? [...new Set(names)] : null;
  } catch {
    return null;
  }
}
