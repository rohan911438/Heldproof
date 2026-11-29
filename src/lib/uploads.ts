/** Evidence files clients may see: documents, images, recordings, exports and email files. */
export const EVIDENCE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  txt: "text/plain",
  csv: "text/csv",
  eml: "message/rfc822",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** Content type to store for an evidence upload, decided by extension (never trust the browser's type), or null if not allowed. */
export function evidenceContentType(fileName: string): string | null {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  return EVIDENCE_TYPES[ext] ?? null;
}

/** SVG can carry script. Reject anything with scripts, event handlers, foreign objects or javascript: URLs. */
export function isSafeSvg(markup: string): boolean {
  return !/<script|<foreignObject|\son\w+\s*=|javascript:|<iframe|<embed|<object/i.test(markup);
}
