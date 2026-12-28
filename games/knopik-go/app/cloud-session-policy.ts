/** A renewed JWT or repeated SIGNED_IN event is the same game identity. */
export function shouldLoadCloudGame(loadedUserId: string | null | undefined, nextUserId: string | null | undefined) {
  return Boolean(nextUserId && loadedUserId !== nextUserId);
}

/** PostgREST reports transport/timeout failures as status 0, independent of browser language.
 * Cached play still requires an existing verified identity and its matching device save. */
export function isTemporaryReadFailure(status: number): boolean {
  return status === 0 || status === 502 || status === 503 || status === 504;
}
