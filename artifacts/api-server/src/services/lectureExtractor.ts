import lecturesRaw from "../data/lectures.json";

export interface LectureSummary {
  id: number;
  romanNumeral: string;
  title: string;
  pageRange: string;
  synopsis: string;
}

export interface LectureData extends LectureSummary {
  paragraphs: string[];
  footnotes: Record<string, string>;
}

const lectures = lecturesRaw as LectureData[];

export function getLectureSummaries(): LectureSummary[] {
  return lectures.map(({ id, romanNumeral, title, pageRange, synopsis }) => ({
    id,
    romanNumeral,
    title,
    pageRange,
    synopsis,
  }));
}

export function getLectureById(id: number): LectureData | null {
  if (id < 0 || id > 7) return null;
  return lectures.find((l) => l.id === id) ?? null;
}
