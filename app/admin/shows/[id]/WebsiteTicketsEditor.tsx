"use client";


import { useMemo, useState } from "react";


type Props = {

  show: any;

  venueName?: string;

  venueCity?: string;

  castDisplay?: string;

  hasMarkus?: boolean;

};


const WEEKDAYS = ["SO", "MO", "DI", "MI", "DO", "FR", "SA"];


function dateParts(value?: string | null) {

  if (!value) return { weekday: "–", dayMonth: "–", year: "–" };


  const [y, m, d] = String(value).split("-").map(Number);


  if (!y || !m || !d) {

    return { weekday: "–", dayMonth: "–", year: "–" };

  }


  const date = new Date(y, m - 1, d);


  return {

    weekday: WEEKDAYS[date.getDay()],

    dayMonth: `${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}.`,

    year: String(y),

  };

}


export default function WebsiteTicketsEditor({

  show,

  venueName = "",

  venueCity = "",

  castDisplay = "",

  hasMarkus = false,

}: Props) {

  const [ticketLink, setTicketLink] = useState(show.ticket_link || "");

  const [websiteVisible, setWebsiteVisible] = useState(

    show.website_visible === true

  );


  const [ticketStatus, setTicketStatus] = useState(

    show.free_entry === true
      ? "free_entry"
      : show.ticket_status || "available"

  );


  const [badge, setBadge] = useState(
    String(show.website_badge || "").trim().toUpperCase() === "EINTRITT FREI"
      ? ""
      : show.website_badge || ""
  );


  const date = useMemo(

    () => dateParts(show.show_date),

    [show.show_date]

  );


  const effectiveBadge = badge.trim();


  const timeLabel = show.start_time
    ? `${String(show.start_time).slice(0, 5)} UHR`
    : "";

  const castLabel =
    castDisplay.trim() ||
    (hasMarkus ? "MARKUS SCHELL" : "");

  /*

   * ---------------------------------------------------------

   * BUTTON / TICKETSTATUS IN DER WEBSITE-VORSCHAU

   * ---------------------------------------------------------

   */


  const actionLabel =
    ticketStatus === "sold_out"
      ? "AUSVERKAUFT"
      : ticketStatus === "low_stock"
        ? "RESTKARTEN"
        : ticketStatus === "free_entry"
          ? "EINTRITT FREI"
          : ticketStatus === "info_pending"
            ? "INFOS FOLGEN"
            : ticketLink.trim()
              ? "TICKETS"
              : "INFOS FOLGEN";

  const actionIsStatus =
    ticketStatus === "sold_out" ||
    ticketStatus === "low_stock" ||
    ticketStatus === "free_entry";

  const freeEntry = ticketStatus === "free_entry";

  return (

    <div className="space-y-5">


      {/* =====================================================

          BEARBEITUNG

          \===================================================== */}


      <div className="grid gap-3 md:grid-cols-2">


        {/* Ticketlink */}


        <label className="grid gap-1.5 text-[11px] font-semibold text-zinc-500">

          Ticketlink / Info-Link


          <input

            name="ticket_link"

            value={ticketLink}

            onChange={(e) =>

              setTicketLink(e.target.value)

            }

            placeholder="https://…"

            className="

              h-11

              w-full

              rounded-xl

              border

              border-zinc-300

              bg-white

              px-3

              text-sm

              font-bold

              text-zinc-900

              outline-none

              transition

              focus:border-zinc-400

            "

          />

        </label>


        {/* Ticketstatus */}


        <label className="grid gap-1.5 text-[11px] font-semibold text-zinc-500">

          Ticketstatus


          <select

            name="ticket_status"

            value={ticketStatus}

            onChange={(e) =>

              setTicketStatus(e.target.value)

            }

            className="

              h-11

              w-full

              rounded-xl

              border

              border-zinc-300

              bg-white

              px-3

              text-sm

              font-bold

              text-zinc-900

              outline-none

              transition

              focus:border-zinc-400

            "

          >

            <option value="available">

              Im Verkauf

            </option>


            <option value="low_stock">

              Restkarten

            </option>


            <option value="sold_out">

              Ausverkauft

            </option>

            <option value="free_entry">

              Eintritt frei

            </option>


            <option value="info_pending">

              Infos folgen

            </option>

          </select>

        </label>


        {/* Website-Badge */}


        <label className="grid gap-1.5 text-[11px] font-semibold text-zinc-500">

          Website-Badge


          <input

            name="website_badge"

            value={badge}

            onChange={(e) =>

              setBadge(e.target.value)

            }

            placeholder="z. B. PREMIERE, ZUSATZSHOW, SPECIAL"

            className="

              h-11

              w-full

              rounded-xl

              border

              border-zinc-300

              bg-white

              px-3

              text-sm

              font-bold

              text-zinc-900

              outline-none

              transition

              focus:border-zinc-400

            "

          />

        </label>


        <input
          type="hidden"
          name="free_entry"
          value={freeEntry ? "on" : ""}
        />


        {/* Homepage */}
        <div className="grid gap-1.5">
          {/* Exakt dieselbe Label-Zeile wie beim Website-Badge */}
          <div
            className="invisible text-[11px] font-semibold text-zinc-500"
            aria-hidden="true"
          >
            Website-Badge
          </div>

          <label
            className={`
              flex
              h-11
              cursor-pointer
              items-center
              gap-3
              rounded-xl
              border
              px-4
              text-sm
              font-black
              transition
              ${
                websiteVisible
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-zinc-300 bg-white text-zinc-700"
              }
            `}
          >
            <input
              type="checkbox"
              name="website_visible"
              checked={websiteVisible}
              onChange={(e) => setWebsiteVisible(e.target.checked)}
              className="h-4 w-4"
            />

            Auf Homepage veröffentlichen
          </label>
        </div>


      </div>


      {/* =====================================================

          WEBSITE-VORSCHAU

          \===================================================== */}


      <div className="border-t border-zinc-200 pt-5">


        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">


          <div>

            <div className="text-[11px] font-black uppercase tracking-[.16em] text-zinc-400">

              Vorschau auf sonja-gruendemann.de

            </div>


            <div className="mt-1 text-xs font-semibold text-zinc-500">

              So erscheint der Termin im Bereich „Live“.

            </div>

          </div>


          {!websiteVisible && (

            <span className="rounded-full bg-amber-50 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.12em] text-amber-700 ring-1 ring-amber-200">

              Nicht veröffentlicht

            </span>

          )}


        </div>


        <div
          className={`overflow-x-auto border-y border-[#d7cbc4] px-3 py-2 ${
            websiteVisible ? "bg-[#f5ebe5]" : "bg-[#f5ebe5] opacity-55"
          }`}
        >
          <div className="grid min-w-[760px] grid-cols-[190px_minmax(0,1fr)_170px] items-center gap-5 py-3">
            {/* Datum */}
            <div className="text-[#3b5869]">
              <div className="font-serif text-[42px] font-semibold leading-none tracking-[-0.04em]">
                {date.dayMonth}
              </div>
              <div className="mt-2 pl-1 text-[12px] font-bold uppercase tracking-[0.28em] text-[#b74772]">
                {date.year}
              </div>
            </div>

            {/* Programm und Termin-Metadaten */}
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-3">
                <div className="min-w-0 truncate font-serif text-[34px] font-semibold leading-none tracking-[-0.035em] text-[#3b5869]">
                  {show.program || "Programm offen"}
                </div>
                {effectiveBadge && (
                  <span className="inline-flex shrink-0 -rotate-3 items-center whitespace-nowrap rounded-sm bg-[#b74772] px-2.5 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-white">
                    {effectiveBadge}
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-bold uppercase tracking-[0.12em]">
                <span className="text-[#b74772]">
                  {venueName || "Spielstätte offen"}
                  {venueCity ? `, ${venueCity}` : ""}
                </span>
                {show.start_time && <span className="text-[#3b5869]">· {timeLabel}</span>}
                {castLabel && <span className="text-[#6b8290]">· MIT {castLabel}</span>}
              </div>
            </div>

            {/* Ticket / Status */}
            <div className="flex justify-end">
              {actionIsStatus ? (
                <span
                  className={`inline-flex min-h-[44px] min-w-[150px] items-center justify-center whitespace-nowrap rounded-sm border-2 px-4 py-2 text-center text-[12px] font-black uppercase tracking-[0.12em] ${
                    ticketStatus === "sold_out"
                      ? "border-[#3b5869] bg-[#3b5869] text-white"
                      : "border-[#b74772] bg-transparent text-[#b74772]"
                  }`}
                >
                  {actionLabel} ↗
                </span>
              ) : (
                <span
                  className={`inline-flex min-h-[44px] min-w-[150px] items-center justify-center whitespace-nowrap rounded-sm border-2 px-4 py-2 text-center text-[12px] font-black uppercase tracking-[0.12em] ${
                    ticketLink.trim()
                      ? "border-[#3b5869] bg-[#3b5869] text-white"
                      : "border-[#b74772] bg-transparent text-[#b74772]"
                  }`}
                >
                  {actionLabel} ↗
                </span>
              )}
            </div>
          </div>
        </div>

    </div>

  </div>

  );

}
