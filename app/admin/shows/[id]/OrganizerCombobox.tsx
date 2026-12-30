"use client";

import { useEffect, useRef, useState } from "react";

type Organizer = {
  id: string;
  name?: string | null;
  city?: string | null;
  postal_code?: string | null;
};

const special: Organizer[] = [
  { id: "", name: "Kein separater Veranstalter – Spielstätte ist Vertragspartner" },
  { id: "self_organized", name: "Eigenveranstaltung – Sonja Gründemann" },
];

const label = (item: Organizer) => `${item.name || "Ohne Namen"}${item.city ? ` · ${item.city}` : ""}`;

export default function OrganizerCombobox({
  organizers,
  defaultValue,
  defaultTicketing,
}: {
  organizers: Organizer[];
  defaultValue?: string | null;
  defaultTicketing?: string | null;
}) {
  const [value, setValue] = useState(defaultValue || "");
  const selected = [...special, ...organizers].find(item => item.id === value);
  const [query, setQuery] = useState(selected ? label(selected) : "");
  const [open, setOpen] = useState(false);
  const [ticketing, setTicketing] = useState<string>(
    defaultTicketing === "own" || defaultTicketing === "venue" ? defaultTicketing : ""
  );
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const selectedLabel = selected ? label(selected) : "";
  const q = query === selectedLabel ? "" : query.trim().toLowerCase();
  const matches = organizers
    .filter(item => [item.name, item.city, item.postal_code].filter(Boolean).join(" ").toLowerCase().includes(q))
    .slice(0, 12);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery(selectedLabel);
      }
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [selectedLabel]);

  function choose(item: Organizer) {
    setValue(item.id);
    setQuery(label(item));
    setOpen(false);
  }

  return (
    <div className="grid gap-3">
      <div
        ref={root}
        className="relative block"
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setOpen(false);
            setQuery(selectedLabel);
          }
        }}
      >
        <label className="mb-1.5 block text-xs font-black text-zinc-500" htmlFor="organizer-search">
          Vertragspartner
        </label>
        <input type="hidden" name="organizer_id" value={value} />
        <div className="relative">
          <input
            id="organizer-search"
            ref={input}
            value={query}
            autoComplete="off"
            placeholder="Name, Ort oder PLZ suchen …"
            onFocus={() => { setOpen(true); input.current?.select(); }}
            onChange={event => { setQuery(event.target.value); setOpen(true); }}
            onKeyDown={event => {
              if (event.key === "Escape") {
                setOpen(false);
                setQuery(selectedLabel);
                input.current?.blur();
              }
              if (event.key === "Enter" && open) event.preventDefault();
            }}
            className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 pr-10 text-sm font-bold text-zinc-900"
          />
          <button
            type="button"
            aria-label="Veranstalter suchen"
            onClick={() => { setQuery(""); setOpen(true); input.current?.focus(); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            ×
          </button>
        </div>
        {open && (
          <div className="absolute z-50 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-zinc-200 bg-white p-1 shadow-xl">
            {[...special, ...matches].map(item => (
              <button
                key={item.id || "venue"}
                type="button"
                onMouseDown={event => event.preventDefault()}
                onClick={() => choose(item)}
                className="block w-full rounded-lg px-3 py-2 text-left transition hover:bg-[#fbf7ef]"
              >
                <div className="text-sm font-black text-zinc-900">{item.name || "Ohne Namen"}</div>
                {item.id && item.id !== "self_organized" && (
                  <div className="text-xs font-semibold text-zinc-500">
                    {[item.postal_code, item.city].filter(Boolean).join(" ") || "Ort offen"}
                  </div>
                )}
              </button>
            ))}
            {!matches.length && (
              <div className="px-3 py-4 text-sm font-bold text-zinc-600">
                Keine weiteren Veranstalter gefunden.
              </div>
            )}
          </div>
        )}
      </div>

      {value === "self_organized" && (
        <label className="grid gap-1.5 text-xs font-black text-zinc-500">
          Ticketabrechnung
          <select
            name="self_organized_ticketing"
            value={ticketing}
            onChange={event => setTicketing(event.target.value)}
            className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm font-bold text-zinc-900"
          >
            <option value="">Noch nicht festgelegt</option>
            <option value="own">Eigener Ticketverkauf durch Sonja</option>
            <option value="venue">Ticketabrechnung über die Spielstätte</option>
          </select>
        </label>
      )}
    </div>
  );
}
