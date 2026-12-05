"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("RupeeLedger page error", error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6" role="alert">
      <h1 className="font-headline text-headline-lg">The calculator hit a problem</h1>
      <p className="text-body-md">Your saved inputs are still in this browser. Try loading the calculator again.</p>
      <button className="btn-rl-primary w-fit" onClick={reset} type="button">
        Reload calculator
      </button>
    </main>
  );
}
