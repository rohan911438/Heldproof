"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/ui/states";

/** Keeps the sidebar and header usable when one page fails; the user can retry in place. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="py-10">
      <h1 className="sr-only">Something went wrong</h1>
      <ErrorState
        description={`This page couldn't load. Your data is safe; please try again.${error.digest ? ` (Reference ${error.digest})` : ""}`}
        onRetry={reset}
      />
    </div>
  );
}
