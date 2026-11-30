import { isMarkusSchell, MARKUS_CAST_NAME } from "./show-cast";
import { supabaseAdmin } from "./supabaseAdmin";

export async function getMarkusShowIds(showIds?: string[]) {
  const ids = new Set<string>();
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    let query = supabaseAdmin.schema("booking").from("show_cast")
      .select("show_id, name").ilike("name", `%${MARKUS_CAST_NAME}%`)
      .order("show_id").order("name").range(offset, offset + pageSize - 1);
    if (showIds) query = query.in("show_id", showIds);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    for (const row of data) {
      if (isMarkusSchell(row.name)) ids.add(row.show_id);
    }
    if (data.length < pageSize) return ids;
  }
}

export async function getMarkusShows<T>(load: (ids: string[]) => PromiseLike<{
  data: T[] | null;
  error: { message: string } | null;
}>) {
  const ids = [...await getMarkusShowIds()];
  const shows: T[] = [];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const { data, error } = await load(ids.slice(offset, offset + 100));
    if (error) throw new Error(error.message);
    shows.push(...(data ?? []));
  }
  return shows;
}
