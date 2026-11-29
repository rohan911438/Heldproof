"use client";

/** Last-resort boundary for errors in the root layout itself. Must render its own <html>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0, padding: 16, textAlign: "center" }}>
        <main>
          <h1 style={{ fontSize: 22, margin: 0 }}>Heldproof hit an unexpected error</h1>
          <p style={{ color: "#6b706b" }}>Your data is safe. Please try again.{error.digest ? ` Reference ${error.digest}.` : ""}</p>
          <button onClick={reset} style={{ marginTop: 12, padding: "10px 18px", borderRadius: 8, border: 0, background: "#0f7a52", color: "#fff", cursor: "pointer" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
