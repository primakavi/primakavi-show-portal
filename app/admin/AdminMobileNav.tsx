"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useEffect, type ReactNode } from "react";
import {
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  Clapperboard,
  Clock,
  ContactRound,
  LayoutDashboard,
  List,
  Mail,
  Map,
  MapPin,
  Piano,
  Target,
  Trophy,
  UsersRound,
  CircleHelp,
  X,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
  active?: (path: string) => boolean;
};

type GroupId = "acquisition" | "contacts" | "shows" | "crew";

const groups: {
  id: GroupId;
  title: string;
  icon: ReactNode;
  items: NavItem[];
}[] = [
  {
    id: "acquisition",
    title: "Akquise",
    icon: <Target size={21} />,
    items: [
      {
        href: "/admin/acquisition",
        label: "Alle Akquisen",
        icon: <List size={17} />,
        active: p =>
          p.startsWith("/admin/acquisition") &&
          !p.startsWith("/admin/acquisition/follow-ups") &&
          !p.startsWith("/admin/acquisition/applications"),
      },
      {
        href: "/admin/acquisition/follow-ups",
        label: "Wiedervorlagen",
        icon: <Clock size={17} />,
      },
      {
        href: "/admin/mail",
        label: "Mail-Zentrale",
        icon: <Mail size={17} />,
      },
      {
        href: "/admin/locations/discover",
        label: "Locations entdecken",
        icon: <MapPin size={17} />,
      },
      {
        href: "/admin/acquisition/applications",
        label: "Wettbewerbe",
        icon: <Trophy size={17} />,
      },
    ],
  },
  {
    id: "contacts",
    title: "Kontakte",
    icon: <ContactRound size={21} />,
    items: [
      {
        href: "/admin/locations",
        label: "Locations",
        icon: <MapPin size={17} />,
        active: p =>
          p === "/admin/locations" ||
          (p.startsWith("/admin/locations/") &&
            !p.startsWith("/admin/locations/discover")),
      },
      {
        href: "/admin/organizers",
        label: "Veranstalter",
        icon: <Building2 size={17} />,
      },
    ],
  },
  {
    id: "shows",
    title: "Shows",
    icon: <Clapperboard size={21} />,
    items: [
      {
        href: "/admin/shows",
        label: "Alle Shows",
        icon: <CalendarDays size={17} />,
      },
      {
        href: "/admin/tourkarte",
        label: "Tourkarte",
        icon: <Map size={17} />,
      },
    ],
  },
  {
    id: "crew",
    title: "Crew",
    icon: <UsersRound size={21} />,
    items: [
      {
        href: "/admin/markus",
        label: "Markus",
        icon: <Piano size={17} />,
      },
    ],
  },
];

function isActive(item: NavItem, pathname: string) {
  return item.active
    ? item.active(pathname)
    : item.href === "/admin"
      ? pathname === "/admin"
      : pathname === item.href ||
        pathname.startsWith(`${item.href}/`);
}

export default function AdminMobileNav({
  user,
  role,
}: {
  user: any;
  role: string | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);

  const isMarkusRole = role === "markus";

  const activeGroup = groups.find(group =>
    group.items.some(item => isActive(item, pathname))
  )?.id;

  const [expanded, setExpanded] = useState<
    Record<GroupId, boolean>
  >({
    acquisition: activeGroup === "acquisition",
    contacts: activeGroup === "contacts",
    shows: activeGroup === "shows",
    crew: activeGroup === "crew",
  });

  useEffect(() => {
    if (activeGroup) {
      setExpanded(previous => ({
        ...previous,
        [activeGroup]: true,
      }));
    }
  }, [activeGroup]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function renderLink(item: NavItem, nested = false) {
    const active = isActive(item, pathname);
    const query = searchParams.toString();

    const href =
      (item.href === "/admin/locations/discover" ||
        item.href === "/admin/acquisition/applications") &&
      !active
        ? `${item.href}?${new URLSearchParams({
            returnTo: query
              ? `${pathname}?${query}`
              : pathname,
          })}`
        : item.href;

    return (
      <Link
        key={item.href}
        href={href}
        aria-current={active ? "page" : undefined}
        onClick={() => setOpen(false)}
        className={[
          "flex items-center gap-3 rounded-xl transition",
          nested
            ? "px-3 py-2.5 text-sm font-semibold"
            : "px-2.5 py-2 text-[15px] font-black",
          active
            ? "bg-[#f1eee7] text-zinc-950"
            : "text-zinc-600 hover:bg-[#f7f3eb]",
        ].join(" ")}
      >
        <span
          className={[
            "flex shrink-0 items-center justify-center",
            nested
              ? "h-6 w-6"
              : "h-10 w-10 rounded-xl",
            !nested
              ? active
                ? "bg-[#d9ff00]"
                : "bg-[#f1eee7]"
              : "",
          ].join(" ")}
        >
          {item.icon}
        </span>

        <span>{item.label}</span>
      </Link>
    );
  }

  function renderGroup(group: (typeof groups)[number]) {
    const groupActive = group.items.some(item =>
      isActive(item, pathname)
    );

    return (
      <section key={group.id}>
        <button
          type="button"
          aria-expanded={expanded[group.id]}
          onClick={() =>
            setExpanded(previous => ({
              ...previous,
              [group.id]: !previous[group.id],
            }))
          }
          className={[
            "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[15px] font-black",
            groupActive
              ? "bg-[#f7f3eb] text-zinc-950"
              : "text-zinc-800 hover:bg-[#f7f3eb]",
          ].join(" ")}
        >
          <span
            className={[
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              groupActive
                ? "bg-[#d9ff00]"
                : "bg-[#f1eee7]",
            ].join(" ")}
          >
            {group.icon}
          </span>

          <span className="flex-1">{group.title}</span>

          <ChevronDown
            size={17}
            className={`text-zinc-400 transition-transform ${
              expanded[group.id] ? "rotate-180" : ""
            }`}
          />
        </button>

        {expanded[group.id] && (
          <div className="ml-[31px] mt-1 space-y-0.5 pb-2">
            {group.items.map(item => renderLink(item, true))}
          </div>
        )}
      </section>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-black/5 bg-[#fbf7ef]/90 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-lg shadow-black/5">
          <Link
            href={isMarkusRole ? "/admin/markus" : "/admin"}
            className="flex items-center gap-3"
          >
            <div className="relative h-10 w-10 overflow-hidden rounded-2xl bg-[#d9ff00] ring-1 ring-black/10">
              <Image
                src="/logo-primakavi.png"
                alt="primakavi"
                fill
                priority
                className="object-cover"
              />
            </div>

            <div>
              <p className="text-sm font-black text-zinc-950">
                primakavi
              </p>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
                Show Portal
              </p>
            </div>
          </Link>

          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            className="rounded-full bg-zinc-950 px-4 py-2 text-xs font-black text-white"
          >
            Menü
          </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-[100] lg:hidden">
          <button
            type="button"
            aria-label="Menü schließen"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />

          <aside className="absolute right-0 top-0 flex h-[100dvh] w-[86vw] max-w-sm flex-col bg-[#fffdf8] px-5 py-5 shadow-2xl">
            <div className="mb-5 flex shrink-0 items-center justify-between">
              <div>
                <p className="text-lg font-black text-zinc-950">
                  Menü
                </p>
                <p className="text-xs font-bold text-zinc-400">
                  {isMarkusRole
                    ? "Markus-Bereich"
                    : "Admin-Bereich"}
                </p>
              </div>

              <button
                type="button"
                aria-label="Menü schließen"
                onClick={() => setOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-950 text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-3 shrink-0 border-t border-black/5" />

            <nav className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1">
              {isMarkusRole ? (
                <>
                  {renderLink({
                    href: "/admin/markus",
                    label: "Meine Shows",
                    icon: <Piano size={21} />,
                    active: p => p === "/admin/markus",
                  })}

                  {renderLink({
                    href: "/admin/markus/tourkarte",
                    label: "Meine Karte",
                    icon: <Map size={21} />,
                  })}
                </>
              ) : (
                <>
                  {renderLink({
                    href: "/admin",
                    label: "Dashboard",
                    icon: <LayoutDashboard size={21} />,
                  })}

                  {groups.slice(0, 3).map(renderGroup)}

                  {renderLink({
                    href: "/admin/analytics",
                    label: "Auswertung",
                    icon: <BarChart3 size={21} />,
                  })}

                  {renderGroup(groups[3])}
                </>
              )}
            </nav>

            <div className="mt-3 shrink-0 space-y-3">
              {!isMarkusRole &&
                renderLink({
                  href: "/admin/help",
                  label: "Hilfe",
                  icon: <CircleHelp size={21} />,
                })}

              <div className="border-t border-black/5 pt-4">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
                  Eingeloggt
                </p>

                <p className="mt-2 truncate text-sm font-black text-zinc-900">
                  {user?.email || "—"}
                </p>

                {role && (
                  <p className="mt-1 text-xs font-bold text-zinc-400">
                    Rolle: {role}
                  </p>
                )}

                <a
                  href="/logout"
                  className="mt-4 flex h-11 items-center justify-center rounded-2xl bg-zinc-950 text-sm font-black text-white"
                >
                  Logout
                </a>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}