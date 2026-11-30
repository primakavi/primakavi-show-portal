export default function WorkStatCard({
  icon,
  value,
  label,
  active,
  onClick,
  critical = false,
}: {
  icon: string;
  value: number;
  label: string;
  active: boolean;
  onClick: () => void;
  critical?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        "group w-full rounded-[1.4rem] px-5 py-4 text-left shadow-lg shadow-black/[0.03] ring-1 transition",
        active
          ? critical
            ? "bg-red-50 ring-red-200"
            : "bg-lime-100 ring-lime-200"
          : critical && value > 0
            ? "bg-white ring-red-100 hover:-translate-y-0.5 hover:bg-red-50"
            : "bg-white ring-black/5 hover:-translate-y-0.5 hover:bg-[#faf8f2]",
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="shrink-0 text-3xl">{icon}</div>

          <div className="min-w-0">
            <p
              className={[
                "text-2xl font-black leading-none",
                active && critical ? "text-red-700" : "text-zinc-950",
              ].join(" ")}
            >
              {value}
            </p>

            <p
              className={[
                "mt-1 truncate text-xs font-semibold",
                active && critical
                  ? "text-red-600"
                  : active
                    ? "text-zinc-700"
                    : "text-zinc-400",
              ].join(" ")}
            >
              {label}
            </p>
          </div>
        </div>

        <div
          className={[
            "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black transition",
            active
              ? critical
                ? "bg-red-500 text-white"
                : "bg-zinc-950 text-white"
              : "bg-[#fbf7ef] text-zinc-300 group-hover:text-zinc-600",
          ].join(" ")}
        >
          {active ? "✓" : "→"}
        </div>
      </div>
    </button>
  );
}
