const steps = [
  { state: "Booked", time: "Mon 09:14", tone: "text-status-booked" },
  { state: "Held", time: "Tue 15:02", tone: "text-status-held" },
  { state: "Client-verified", time: "Tue 17:40", tone: "text-status-verified" },
  { state: "Invoiced", time: "Nov 30", tone: "text-foreground" },
] as const;

export default function Home() {
  return (
    <main className="bg-ledger-grid relative flex flex-1 flex-col items-center justify-center px-4 py-24">
      <div className="mx-auto w-full max-w-3xl text-center">
        <p className="bg-surface text-muted-foreground mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs">
          <span className="bg-accent size-1.5 rounded-full" aria-hidden />
          In development
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Every meeting verified.
          <br />
          Every invoice backed by proof.
        </h1>
        <p className="text-muted-foreground mx-auto mt-6 max-w-xl text-base text-pretty sm:text-lg">
          Heldproof is the proof layer for outbound agencies. It works on top of Smartlead,
          Instantly, HeyReach and EmailBison.
        </p>
      </div>

      <ol
        aria-label="Example meeting ledger"
        className="bg-border mt-14 grid w-full max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-lg border sm:grid-cols-4"
      >
        {steps.map((s) => (
          <li key={s.state} className="bg-surface px-4 py-5 text-left">
            <p className={`text-sm font-medium ${s.tone}`}>{s.state}</p>
            <p className="text-muted-foreground mt-1 font-mono text-xs tabular-nums">{s.time}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
