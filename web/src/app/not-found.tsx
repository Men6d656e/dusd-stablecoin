import Link from "next/link";

export default function NotFound() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-neutral-500">
        That route does not exist in the dUSD app. Check the address or go back
        to the dashboard.
      </p>
      <Link href="/dashboard" className="text-sm underline underline-offset-2">
        Back to dashboard
      </Link>
    </section>
  );
}
