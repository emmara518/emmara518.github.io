import { PageSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6">
      <PageSkeleton cards={4} rows={5} />
    </div>
  );
}
