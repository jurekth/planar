import type { ReactNode } from "react";
import { cn } from "@newfront/ui/lib/utils";
import { Heading } from "../letter";
import "./part.css";

/** One part of the page: a heading with letters at work over a drawing of what it is about. */
export function Part({
  id,
  label,
  title,
  text,
  className,
  children,
}: {
  id: string;
  /** The heading as it reads. */
  label: string;
  title: ReactNode;
  text: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("part", className)}>
      <header>
        <Heading label={label}>{title}</Heading>
        <p>{text}</p>
      </header>
      <div className="part-body">{children}</div>
    </section>
  );
}
