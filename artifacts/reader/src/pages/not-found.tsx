import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/lib/reader-prefs";

export default function NotFound() {
  usePageTitle("Page not found — The Reconstruction of Religious Thought in Islam");
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background p-4 text-center">
      <p className="text-sm font-serif font-semibold uppercase tracking-[0.2em] text-primary/70">404</p>
      <h1 className="font-serif text-2xl font-bold text-foreground">This page isn’t part of the reader.</h1>
      <p className="max-w-sm font-serif text-muted-foreground">The address may be mistyped, or the page may have moved.</p>
      <Link href="/">
        <Button variant="outline" className="font-serif">Return to Library</Button>
      </Link>
    </main>
  );
}
