"use client";

import { useActionState } from "react";
import { transferCompetition } from "./actions";

export default function TransferButton({ id }: { id: string }) {
  const [message, action, pending] = useActionState(transferCompetition, "");
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button disabled={pending} className="whitespace-nowrap rounded-full bg-lime-300 px-4 py-2 font-bold text-zinc-950 disabled:opacity-50">
        {pending ? "Übernimmt …" : "In Akquise übernehmen"}
      </button>
      {message && <p role="alert" className="mt-2 text-xs text-red-700">{message}</p>}
    </form>
  );
}
