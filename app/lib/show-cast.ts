export const MARKUS_CAST_NAME = "Markus Schell";

export function isMarkusSchell(name: unknown) {
  return typeof name === "string" && name.trim().toLowerCase() === MARKUS_CAST_NAME.toLowerCase();
}

export function isShowSonja(name: unknown) {
  return typeof name === "string" && /^sonja(?:\s+(?:gründemann|gruendemann))?$/i.test(name.trim());
}
