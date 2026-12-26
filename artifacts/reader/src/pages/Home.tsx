import React from 'react';
import { Link } from 'wouter';
import { BookOpen, Moon, Network, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getLectureMeta, guidedLectures, lectures } from '@/lib/lecture-data';
import { getUnfinished, useTheme } from '@/lib/reader-prefs';

export function Home() {
  const preface = lectures.find((l) => l.id === 0);
  const mainLectures = lectures.filter((l) => l.id > 0);
  const { theme, toggle } = useTheme();
  const last = getUnfinished();
  const lastMeta = last ? getLectureMeta(last.id) : undefined;
  const numerals = guidedLectures.map((l) => l.romanNumeral);
  const guided = numerals.length > 1 ? `Lectures ${numerals.slice(0, -1).join(', ')} and ${numerals.at(-1)}` : `Lecture ${numerals[0]}`;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container max-w-4xl mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3 text-primary">
              <BookOpen className="h-6 w-6" />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground"
              onClick={toggle}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-foreground mb-4 leading-tight">
            The Reconstruction of Religious Thought in Islam
          </h1>
          <h2 className="text-xl md:text-2xl font-serif text-muted-foreground italic mb-6">
            Muhammad Iqbal, 1930 (expanded edition, 1934)
          </h2>
          <p className="text-foreground/80 leading-relaxed max-w-2xl font-serif">
            A landmark work of Islamic philosophy that reconstructed Islamic thought in dialogue with modern science and philosophy. Read Iqbal’s text on its own, or with a short explanation in plain words under each passage, and tap a word to learn about the people and ideas he mentions. So far, {guided} can also be read in brief, or with a deeper look at the thinkers he is answering.
          </p>
        </div>
      </header>

      <main className="container max-w-4xl mx-auto px-4 py-12">
        <figure className="mb-12">
          <img
            src={`${import.meta.env.BASE_URL}diagrams/01-book-map.svg`}
            alt="The seven lectures of the Reconstruction as a journey from knowing to whether religion is possible"
            loading="lazy"
            className="w-full h-auto rounded-2xl border border-border/50 bg-[#FAF6EF]"
          />
          <figcaption className="mt-3 text-center font-serif text-sm italic text-muted-foreground">
            The Reconstruction at a glance: one question, seven lectures.
          </figcaption>
        </figure>
        <div className="space-y-12">
          {last && lastMeta && (
            <Link href={`/lecture/${last.id}?resume=1`} className="block">
              <div
                className="group flex items-center justify-between gap-4 p-5 rounded-2xl bg-primary/5 border border-primary/20 hover:border-primary/40 transition-colors cursor-pointer"
                data-testid="continue-reading"
              >
                <div>
                  <p className="font-serif text-xs uppercase tracking-[0.18em] text-primary/70 mb-1">Continue reading</p>
                  <p className="font-serif text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                    {last.id === 0 ? 'Preface' : `Lecture\u00a0${lastMeta.romanNumeral}: ${lastMeta.title}`}
                  </p>
                </div>
                <span className="font-serif text-sm text-muted-foreground whitespace-nowrap">
                  {last.part ? 'In brief' : `${Math.round(last.fraction * 100)}% read`}
                </span>
              </div>
            </Link>
          )}
          {preface && (
            <div>
              <h3 className="font-serif font-semibold text-2xl mb-6 flex items-center gap-4">
                <span className="h-px bg-border flex-1"></span>
                <span>Preface</span>
                <span className="h-px bg-border flex-1"></span>
              </h3>
              <Link href="/lecture/0" className="block">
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

          <Link href="/graph" className="block">
            <div className="group flex items-start gap-4 rounded-2xl border border-primary/20 bg-primary/[0.04] p-6 transition-all duration-300 hover:border-primary/40 hover:shadow-lg cursor-pointer" data-testid="home-concept-graph">
              <Network className="mt-1 h-6 w-6 flex-none text-primary" aria-hidden="true" />
              <div>
                <h3 className="font-serif text-xl font-semibold text-foreground group-hover:text-primary transition-colors">Concept Graph &amp; Interlocutor Map</h3>
                <p className="mt-1 font-serif text-muted-foreground leading-relaxed">
                  See how Iqbal’s core concepts connect across the seven lectures, and where he builds on, critiques or reframes twenty classical Islamic and Western thinkers. Explore at three depths and export to Anki or Obsidian.
                </p>
              </div>
            </div>
          </Link>

          <div>
            <h3 className="font-serif font-semibold text-2xl mb-8 flex items-center gap-4">
              <span className="h-px bg-border flex-1"></span>
              <span>The Lectures</span>
              <span className="h-px bg-border flex-1"></span>
            </h3>
            <div className="space-y-8">
              {mainLectures.map((lecture) => (
                <Link key={lecture.id} href={`/lecture/${lecture.id}`} className="block">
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
      </main>
    </div>
  );
}
