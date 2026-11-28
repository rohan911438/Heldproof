export const STATUS_UI: Record<
  string,
  { label: string; tone: "verified" | "held" | "danger" | "neutral" }
> = {
  connected: { label: "Connected", tone: "verified" },
  syncing: { label: "Syncing", tone: "held" },
  error: { label: "Needs attention", tone: "danger" },
  disconnected: { label: "Disconnected", tone: "neutral" },
};

export function hoursAgoIso(hours: number) {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}
