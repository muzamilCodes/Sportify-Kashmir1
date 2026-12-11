"use client";

import dynamic from "next/dynamic";

const CompareBar = dynamic(() => import("@/components/CompareBar"), { ssr: false });

export default function CompareBarLoader() {
  return <CompareBar />;
}
