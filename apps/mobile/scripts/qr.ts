import { toQR } from "toqr";

/** Draws a QR code with two rows to a line, dark on light in any terminal. */
export function drawQr(text: string) {
  const cells = toQR(text);
  const size = Math.sqrt(cells.length);
  const margin = 2;
  const dark = (row: number, column: number) =>
    row >= 0 &&
    row < size &&
    column >= 0 &&
    column < size &&
    cells[row * size + column] === 1;
  const lines: string[] = [];
  for (let row = -margin; row < size + margin; row += 2) {
    let line = "";
    for (let column = -margin; column < size + margin; column++) {
      const top = dark(row, column);
      const bottom = dark(row + 1, column);
      line += top ? (bottom ? "█" : "▀") : bottom ? "▄" : " ";
    }
    lines.push(`\x1b[30;107m${line}\x1b[0m`);
  }
  return lines.join("\n");
}
