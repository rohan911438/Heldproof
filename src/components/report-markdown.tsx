/** Renders the small markdown subset reports use (# headline, **bold**, - lists, paragraphs). */
export function ReportMarkdown({ md }: { md: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const inline = (s: string, k: string) =>
    s
      .split(/(\*\*.+?\*\*)/g)
      .map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={`${k}-${i}`}>{part.slice(2, -2)}</strong>
        ) : (
          part
        ),
      );
  const flush = (k: string) => {
    if (list.length) {
      blocks.push(
        <ul key={`ul-${k}`} className="my-2 list-disc space-y-1 pl-5">
          {list.map((li, i) => (
            <li key={i}>{inline(li, `${k}-${i}`)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  md.split("\n").forEach((raw, i) => {
    const line = raw.trimEnd();
    if (line.startsWith("- ")) return void list.push(line.slice(2));
    flush(String(i));
    if (line.startsWith("# "))
      blocks.push(
        <h2 key={i} className="mb-3 text-lg font-semibold">
          {line.slice(2)}
        </h2>,
      );
    else if (line)
      blocks.push(
        <p key={i} className="mb-2">
          {inline(line, String(i))}
        </p>,
      );
  });
  flush("end");
  return <div className="text-sm leading-relaxed">{blocks}</div>;
}
