import { Skeleton } from "@/components/ui/skeleton";

export default function ContactsLoading() {
  return (
    <div className="mx-auto max-w-[1800px] px-4 py-6 sm:px-6 sm:py-8" aria-label="Loading contacts">
      <Skeleton className="h-8 w-32" />
      <Skeleton className="mt-6 h-14 w-full" />
      <Skeleton className="mt-6 h-96 w-full rounded-2xl" />
    </div>
  );
}
