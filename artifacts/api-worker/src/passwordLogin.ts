const ADMIN_PASSWORD_LOGIN_IDS = new Set([
  "1454233406438248559",
  "962257272518635522",
]);

export function canUseAdminPasswordLogin(voterId: string, adminLevel: number): boolean {
  return ADMIN_PASSWORD_LOGIN_IDS.has(voterId) && Number.isFinite(adminLevel) && adminLevel >= 1;
}
