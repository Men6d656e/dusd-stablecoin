"use client";

import { Button } from "@/components/ui/button";

/**
 * Route-level error boundary. A render error shows the message and a retry
 * button instead of a blank page; the testnet banner and header stay above it.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="space-y-4" data-testid="route-error">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-red-600" data-testid="route-error-message">
        {error.message || "The page could not be rendered."}
      </p>
      <Button type="button" onClick={reset}>
        Try again
      </Button>
    </section>
  );
}
