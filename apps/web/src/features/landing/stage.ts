import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { itemColors, type ItemColor } from "@newfront/domain";

/** How large an element is, for drawings that place things by the pixel. */
export function useSize(ref: RefObject<Element | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const watcher = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setSize({ width, height });
    });
    watcher.observe(ref.current!);
    return () => watcher.disconnect();
  }, [ref]);
  return size;
}

/** The app's colors as the theme has them, since a canvas can't read variables. */
export function readColors(stage: HTMLElement) {
  const probe = document.createElement("i");
  stage.parentElement!.append(probe);
  const read = (value: string) => {
    probe.style.color = value;
    return getComputedStyle(probe).color;
  };
  const hues = Object.fromEntries(
    itemColors.map((color) => {
      probe.dataset.color = color;
      return [color, read("var(--hue)")];
    }),
  ) as Record<ItemColor, string>;
  const colors = {
    ...hues,
    foreground: read("var(--foreground)"),
    background: read("var(--background)"),
  };
  probe.remove();
  return colors;
}

/** Whether a font has loaded, since a canvas doesn't wait for it. */
export function useFont(font: string) {
  const [ready, setReady] = useState(() => document.fonts.check(font));
  useEffect(() => {
    let current = true;
    void document.fonts.load(font).then(() => {
      if (current) setReady(true);
    });
    return () => {
      current = false;
    };
  }, [font]);
  return ready;
}

/** Makes a canvas as sharp as the screen and returns what draws on it. */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  { width, height }: { width: number; height: number },
) {
  canvas.width = Math.round(width * devicePixelRatio);
  canvas.height = Math.round(height * devicePixelRatio);
  const context = canvas.getContext("2d")!;
  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  return context;
}
