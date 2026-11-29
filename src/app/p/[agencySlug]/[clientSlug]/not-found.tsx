import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/states";

export default function PortalNotFound() {
  return (
    <div className="py-10">
      <h1 className="sr-only">Not found</h1>
      <EmptyState icon={SearchX} title="We couldn't find that" description="It may have been removed. Use the menu above to get back to your meetings and reports." />
    </div>
  );
}
