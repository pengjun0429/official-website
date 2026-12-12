export interface AttendanceCountry {
  fullName: string;
  status: "member" | "observer";
}

export function normalizeCountryName(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}

export function findAttendanceState<T extends AttendanceCountry>(
  states: readonly T[],
  countryName: string,
): T | null {
  const normalizedName = normalizeCountryName(countryName);
  if (!normalizedName) return null;
  return states.find(state => normalizeCountryName(state.fullName) === normalizedName) ?? null;
}
