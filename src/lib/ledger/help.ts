/** Plain-English definitions of ledger terms, shown as "?" help next to labels. */
export const LEDGER_HELP = {
  booked: "A meeting is on the calendar. Nothing is billable yet.",
  held: "The meeting happened: attendance or a recording confirmed it, or you marked it held.",
  verified: "Your client confirmed the meeting happened and was a fit, with one tap or by letting the auto-confirm window pass.",
  payable: "Verified meetings that your billing rule makes chargeable and that aren't on an invoice yet.",
  showRate: "Held meetings as a share of meetings that were due to happen (held plus no-shows).",
} as const;
