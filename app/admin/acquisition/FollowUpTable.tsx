"use client";

import Link from "next/link";
import { useState } from "react";
import WorkStatCard from "./WorkStatCard";

type Reminder = {
  date: string;
  href: string;
  name: string;
  context?: string | null;
  nextStep: string | null;
};

export default function FollowUpTable({ reminders, today }: { reminders: Reminder[]; today: string }) {
  const [filter, setFilter] = useState("all");
  const cards = [
    { key: "all", label: "Alle offenen", icon: "📋", items: reminders },
    { key: "overdue", label: "Überfällig", icon: "🔥", items: reminders.filter(item => item.date < today) },
    { key: "today", label: "Heute", icon: "📅", items: reminders.filter(item => item.date === today) },
    { key: "upcoming", label: "Bevorstehend", icon: "⏭", items: reminders.filter(item => item.date > today) },
  ];
  const visible = cards.find(card => card.key === filter)?.items ?? reminders;

  return (
    <>
      <div role="group" aria-label="Wiedervorlagen filtern" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(card => (
          <WorkStatCard
            key={card.key}
            icon={card.icon}
            label={card.label}
            value={card.items.length}
            active={filter === card.key}
            critical={card.key === "overdue"}
            onClick={() => setFilter(filter === card.key ? "all" : card.key)}
          />
        ))}
      </div>
      <div className="overflow-x-auto rounded-[1.7rem] bg-white shadow-xl shadow-black/[0.04] ring-1 ring-black/5">
        {visible.length === 0 ? (
          <p className="p-5 text-sm text-zinc-600">Keine Wiedervorlagen für diesen Filter.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs font-black uppercase tracking-wider text-zinc-600">
              <tr>
                <th scope="col" className="px-5 py-3">Fällig</th>
                <th scope="col" className="px-5 py-3">Vorgang</th>
                <th scope="col" className="px-5 py-3">Nächster Schritt</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(item => {
                const [year, month, day] = item.date.split("-");
                return (
                  <tr key={item.href} className={`relative border-t border-black/5 transition focus-within:brightness-95 ${item.date < today ? "bg-red-50 hover:bg-red-100" : item.date === today ? "bg-orange-50 hover:bg-orange-100" : "hover:bg-[#f8f3e9]"}`}>
                    <td className="w-36 whitespace-nowrap px-5 py-2.5">
                      <time className="font-semibold tabular-nums" dateTime={item.date}>{day}.{month}.{year}</time>
                    </td>
                    <td className="px-5 py-2.5">
                      <Link className="font-bold hover:underline after:absolute after:inset-0 focus-visible:underline" href={item.href}>
                        {item.name}
                      </Link>
                      {item.context && <p className="mt-0.5 text-xs text-zinc-600">{item.context}</p>}
                    </td>
                    <td className="px-5 py-2.5">{item.nextStep || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
