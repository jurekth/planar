import {
  createBundledHighlighter,
  createSingletonShorthands,
} from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

const createHighlighter = createBundledHighlighter({
  langs: {
    bash: () => import("@shikijs/langs/bash"),
    css: () => import("@shikijs/langs/css"),
    html: () => import("@shikijs/langs/html"),
    javascript: () => import("@shikijs/langs/javascript"),
    json: () => import("@shikijs/langs/json"),
    jsx: () => import("@shikijs/langs/jsx"),
    python: () => import("@shikijs/langs/python"),
    tsx: () => import("@shikijs/langs/tsx"),
    typescript: () => import("@shikijs/langs/typescript"),
    xml: () => import("@shikijs/langs/xml"),
    yaml: () => import("@shikijs/langs/yaml"),
  },
  themes: {
    "vitesse-light": () => import("@shikijs/themes/vitesse-light"),
    "vitesse-dark": () => import("@shikijs/themes/vitesse-dark"),
  },
  engine: () => createJavaScriptRegexEngine(),
});

export const { codeToHtml } = createSingletonShorthands(createHighlighter);
