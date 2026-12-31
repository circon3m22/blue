// Verified profile identities. Display names and admin flags do not grant access.
const GO_USER_IDS = new Set([
  "14b063d8-1790-451b-a354-1f7dcaa41f13",
  "f53a06e6-f782-4969-935a-124a0ea9abe5",
  "bf214a80-2673-440b-9dfe-bd14c93f9ca0",
  "fe41c821-bc46-4e4c-a495-4bb16d3498fb",
]);
export const GO_ACCESS_DENIED = "Вход в Knopik GO доступен Фоме, Proclick, Gazan и Proclicker.";

export function canAccessKnopikGo(userId: string | null | undefined) {
  return typeof userId === "string" && GO_USER_IDS.has(userId);
}

export function isKnopikGoLogin(username: string) {
  return ["foma", "proclick", "gazan", "proclicker"].includes(username.trim().toLowerCase());
}
