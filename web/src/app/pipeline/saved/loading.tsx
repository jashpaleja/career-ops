import { Skeleton } from "@/components/ui/skeleton";

export default function SavedJobLoading() {
  return (
    <div className="mx-auto max-w-[1800px] px-4 py-6 sm:px-6 sm:py-8" aria-label="Loading saved job">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-6 h-9 w-2/3" />
      <Skeleton className="mt-6 h-48 w-full rounded-2xl" />
    </div>
  );
}
