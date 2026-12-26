import { useState } from "react";

export type Line = { id: string; title: string };
/** What any list of lines is made with, whatever else its lines hold. */
export type LineList<T extends Line> = {
  /** What one line is, in lower case. */
  noun: string;
  lines: T[];
  onChange: (lines: T[]) => void;
  /** A new line, to be given an ID and a title. */
  blank: Omit<T, keyof Line>;
  max: number;
};

/** Edits a short list of titles, such as subtodos. */
export function useLines<T extends Line>({
  noun,
  lines,
  onChange,
  blank,
  max,
}: LineList<T>) {
  const [added, setAdded] = useState<string>();
  const full = lines.length >= max;
  return {
    name: noun[0]!.toUpperCase() + noun.slice(1),
    /** The line just added, which takes the focus. */
    added,
    full,
    insert(index: number) {
      if (full) return;
      const id = crypto.randomUUID();
      setAdded(id);
      onChange(lines.toSpliced(index, 0, { ...blank, id, title: "" } as T));
    },
    update: (id: string, part: Partial<T>) =>
      onChange(
        lines.map((line) => (line.id === id ? { ...line, ...part } : line)),
      ),
    remove: (id: string) => onChange(lines.filter((line) => line.id !== id)),
  };
}

/** The lines worth saving. Ones left blank were never meant to be kept. */
export const writtenLines = <T extends Line>(lines: T[]) =>
  lines.flatMap((line) => {
    const title = line.title.trim();
    return title ? [{ ...line, title }] : [];
  });
