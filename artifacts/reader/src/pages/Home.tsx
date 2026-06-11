import React from 'react';
import { Link } from 'wouter';
import { useGetLectures, getGetLecturesQueryKey } from '@workspace/api-client-react';
import { BookOpen } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export function Home() {
  const { data: lectures, isLoading, error } = useGetLectures({
    query: {
      queryKey: getGetLecturesQueryKey(),
    }
  });

  const preface = lectures?.find((l) => l.id === 0);
  const mainLectures = lectures?.filter((l) => l.id > 0);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container max-w-4xl mx-auto px-4 py-8">
          <div className="flex items-center gap-3 text-primary mb-4">
            <BookOpen className="h-6 w-6" />
            <span className="font-serif font-semibold tracking-wide uppercase text-sm">Library Edition</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-foreground mb-4 leading-tight">
            The Reconstruction of Religious Thought in Islam
          </h1>
          <h2 className="text-xl md:text-2xl font-serif text-muted-foreground italic mb-6">
            Muhammad Iqbal, 1930
          </h2>
          <p className="text-foreground/80 leading-relaxed max-w-2xl font-serif">
            A landmark work of Islamic philosophy that reconstructed Islamic thought in dialogue with modern science and philosophy. This scholarly edition features AI-guided annotations to illuminate people, concepts, and philosophical ideas.
          </p>
        </div>
      </header>

      <main className="container max-w-4xl mx-auto px-4 py-12">
        {isLoading ? (
          <div className="space-y-6">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-40 w-full rounded-xl bg-muted/50" />
            ))}
          </div>
        ) : error ? (
          <div className="p-6 bg-destructive/10 text-destructive rounded-xl border border-destructive/20 font-serif">
            Failed to load lectures. Please try refreshing.
          </div>
        ) : (
          <div className="space-y-12">
            {preface && (
              <div>
                <h3 className="font-serif font-semibold text-2xl mb-6 flex items-center gap-4">
                  <span className="h-px bg-border flex-1"></span>
                  <span>Preface</span>
                  <span className="h-px bg-border flex-1"></span>
                </h3>
                <Link href="/lecture/0">
                  <div className="group block p-8 rounded-2xl bg-card border border-border/50 hover:border-primary/30 hover:shadow-lg transition-all duration-300 cursor-pointer">
                    <div className="flex flex-col md:flex-row md:items-baseline gap-4 mb-4">
                      <span className="font-serif text-primary/60 font-medium text-lg w-20 italic">
                        Preface
                      </span>
                      <h4 className="font-serif text-xl font-semibold text-foreground group-hover:text-primary transition-colors">
                        Author's Introduction
                      </h4>
                    </div>
                    <p className="font-serif text-muted-foreground leading-relaxed pl-0 md:pl-24">
                      {preface.synopsis}
                    </p>
                  </div>
                </Link>
              </div>
            )}

            <div>
              <h3 className="font-serif font-semibold text-2xl mb-8 flex items-center gap-4">
                <span className="h-px bg-border flex-1"></span>
                <span>The Lectures</span>
                <span className="h-px bg-border flex-1"></span>
              </h3>
              <div className="space-y-8">
                {mainLectures?.map((lecture) => (
                  <Link key={lecture.id} href={`/lecture/${lecture.id}`}>
                    <div className="group block p-8 rounded-2xl bg-card border border-border/50 hover:border-primary/30 hover:shadow-lg transition-all duration-300 cursor-pointer">
                      <div className="flex flex-col md:flex-row md:items-baseline gap-4 mb-4">
                        <span className="font-serif text-primary/60 font-medium text-lg w-12">
                          {lecture.romanNumeral}.
                        </span>
                        <h4 className="font-serif text-2xl font-bold text-foreground group-hover:text-primary transition-colors">
                          {lecture.title}
                        </h4>
                      </div>
                      <p className="font-serif text-muted-foreground leading-relaxed pl-0 md:pl-16">
                        {lecture.synopsis}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
