import CompareBarLoader from "@/components/CompareBarLoader";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen pb-16 md:pb-0 bg-[var(--color-bg-primary)] transition-colors duration-300">
      {children}
      <CompareBarLoader />
    </div>
  );
}
