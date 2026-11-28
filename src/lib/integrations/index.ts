import { calcom, calendly } from "./providers/calendars";
import { fathom, fireflies } from "./providers/recorders";
import { instantly, smartlead } from "./providers/sequencers";
import type { ProviderAdapter, ProviderId } from "./types";

export const ADAPTERS: Record<ProviderId, ProviderAdapter> = {
  smartlead,
  instantly,
  calcom,
  calendly,
  fathom,
  fireflies,
};

export function getAdapter(id: string): ProviderAdapter | null {
  return (ADAPTERS as Record<string, ProviderAdapter>)[id] ?? null;
}

export type ProviderInfo = {
  id: ProviderId;
  name: string;
  category: "Sending tools" | "Calendars" | "Recorders";
  blurb: string;
  keyLabel?: string;
  keyHelp?: string;
  setup: string[];
  docsUrl: string;
};

export const PROVIDER_INFO: ProviderInfo[] = [
  {
    id: "smartlead",
    name: "Smartlead",
    category: "Sending tools",
    blurb: "Campaigns, replies and lead categories (Interested, Meeting booked).",
    keyLabel: "Smartlead API key",
    keyHelp: "Smartlead → Settings → API key.",
    setup: [
      "In Smartlead, open Settings → Webhooks and add a webhook.",
      "Paste the webhook URL below and pick the events Email reply and Lead category updated.",
      "Save. Heldproof only reads; it never sends from your Smartlead account.",
    ],
    docsUrl: "https://api.smartlead.ai/core/webhooks",
  },
  {
    id: "instantly",
    name: "Instantly",
    category: "Sending tools",
    blurb: "Campaigns, replies, interest status and meetings booked (API v2).",
    keyLabel: "Instantly API key (v2)",
    keyHelp: "Instantly → Settings → Integrations → API keys. Create a v2 key with read scopes.",
    setup: [
      "In Instantly, open Settings → Integrations → Webhooks and add a webhook.",
      "Paste the webhook URL below and select Reply received, Lead interested and Meeting booked.",
      "Save. Heldproof only reads; it never sends from your Instantly account.",
    ],
    docsUrl: "https://developer.instantly.ai/guides/webhook-events",
  },
  {
    id: "calcom",
    name: "Cal.com",
    category: "Calendars",
    blurb: "Bookings become meetings automatically; reschedules and cancellations follow.",
    setup: [
      "In Cal.com, open Settings → Developer → Webhooks → New.",
      "Paste the webhook URL and the signing secret below.",
      "Enable Booking created, Booking rescheduled, Booking cancelled and Meeting ended.",
    ],
    docsUrl: "https://cal.com/help/webhooks",
  },
  {
    id: "calendly",
    name: "Calendly",
    category: "Calendars",
    blurb:
      "Invitee created and canceled events become meetings (webhooks need a paid Calendly plan).",
    setup: [
      "Create a webhook subscription with the Calendly API (events invitee.created and invitee.canceled).",
      "Use the webhook URL below as the callback URL and the signing secret below as signing_key.",
      "Booked meetings appear in Heldproof within seconds.",
    ],
    docsUrl: "https://developer.calendly.com/api-docs/overview/webhooks/webhook-signatures",
  },
  {
    id: "fathom",
    name: "Fathom",
    category: "Recorders",
    blurb: "Recorded calls mark meetings as held and attach the recording and summary as evidence.",
    setup: [
      "In Fathom, open Settings → API access → Add webhook.",
      "Paste the webhook URL below. Fathom shows a signing secret (whsec_…): paste it into Heldproof.",
      "Include the summary so it's attached as evidence.",
    ],
    docsUrl: "https://developers.fathom.ai/webhooks",
  },
  {
    id: "fireflies",
    name: "Fireflies",
    category: "Recorders",
    blurb: "Transcribed calls mark meetings as held with the transcript link and summary.",
    keyLabel: "Fireflies API key",
    keyHelp: "Fireflies → Integrations → Fireflies API. Used only to read meeting details.",
    setup: [
      "In Fireflies, open Settings → Developer settings → Webhooks.",
      "Paste the webhook URL below and the signing secret below.",
      "Heldproof reads the meeting details with your API key after each transcription.",
    ],
    docsUrl: "https://docs.fireflies.ai/graphql-api/webhooks-v2",
  },
];

export * from "./types";
