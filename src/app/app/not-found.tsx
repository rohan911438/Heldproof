import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/states";

/** Shown inside the app shell for missing records, including ones that belong to another workspace. */
export default function AppNotFound() {
  return (
    <div className="py-10">
      <h1 className="sr-only">Not found</h1>
      <EmptyState
        icon={SearchX}
        title="We couldn't find that"
        description="It may have been deleted, or it belongs to a different workspace. Switch workspace from the menu at the top left if you have more than one."
        action={
          <Link href="/app" className="inline-flex h-9 items-center rounded-md border bg-surface px-4 text-sm font-medium hover:bg-muted">
            Back to dashboard
          </Link>
        }
      />
    </div>
  );
}
