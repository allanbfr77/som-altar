export const HEARTBEAT_MS = 20_000;
export const OFFLINE_APOS_MS = 45_000;

export function estaOnline(vistoEmMs, agoraMs) {
  if (vistoEmMs == null) return false;
  return agoraMs - vistoEmMs <= OFFLINE_APOS_MS;
}
