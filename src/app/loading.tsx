import { ProductGridSkeleton } from "@/components/shared/SkeletonLoaders";

export default function Loading() {
  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      <div className="h-[340px] lg:h-[460px] w-full bg-[#0F172A] animate-pulse" />
      <div className="container max-w-[1500px] mx-auto px-4 py-8">
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}
