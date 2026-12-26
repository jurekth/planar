import { Link, useLocation, useRouter } from "@tanstack/react-router";
import { buttonVariants } from "@newfront/ui/components/button";
import { ChevronRightIcon } from "@newfront/ui/components/icons";
import "./next-hero.css";

/**
 * Steps through the landing page's hero variants while choosing between them.
 * A variant is any route with a bare number, after the current page at "/", so
 * adding or deleting a route is all it takes to change the round.
 */
export function NextHero() {
  const { routesByPath } = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const variants = Object.keys(routesByPath)
    .filter((path) => /^\/\d*$/.test(path))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const current = variants.indexOf(pathname);
  if (current === -1) return null;
  return (
    <Link
      to={variants[(current + 1) % variants.length]}
      className={buttonVariants({ size: "lg", className: "next-hero" })}
    >
      Next hero
      <ChevronRightIcon />
    </Link>
  );
}
