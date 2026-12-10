import { join } from "node:path";
import sharp from "sharp";

const CELL_HEIGHT = 560;
const LABEL_HEIGHT = 36;
const PAD = 16;
const GROUND = "#17153A";

/**
 * Builds a contact sheet: one row per screen, one column per viewport width, every screenshot
 * scaled to the same height so the widths stay comparable.
 */
export const contactSheet = async (
  dir: string,
  screens: readonly string[],
  widths: readonly number[],
  output: string,
): Promise<void> => {
  const cells: Array<{ input: Buffer; left: number; top: number }> = [];
  const labels: string[] = [];
  const columnWidths = new Array<number>(widths.length).fill(0);
  const rendered: Array<Array<{ data: Buffer; width: number }>> = [];
  for (const screen of screens) {
    const row: Array<{ data: Buffer; width: number }> = [];
    for (const [column, width] of widths.entries()) {
      const data = await sharp(join(dir, `${screen}-${width}.png`))
        .resize({ height: CELL_HEIGHT })
        .png()
        .toBuffer();
      const meta = await sharp(data).metadata();
      row.push({ data, width: meta.width ?? 0 });
      columnWidths[column] = Math.max(columnWidths[column] ?? 0, meta.width ?? 0);
    }
    rendered.push(row);
  }
  const lefts = columnWidths.map((_, index) =>
    columnWidths.slice(0, index).reduce((sum, w) => sum + w + PAD, PAD),
  );
  const total = (columnWidths.at(-1) ?? 0) + (lefts.at(-1) ?? 0) + PAD;
  const rowHeight = CELL_HEIGHT + LABEL_HEIGHT + PAD;
  for (const [index, row] of rendered.entries()) {
    const top = PAD + index * rowHeight + LABEL_HEIGHT;
    labels.push(
      `<text x="${PAD}" y="${top - 10}" fill="#F2A93B" font-family="Helvetica, Arial, sans-serif" font-size="22" font-weight="700">${screens[index] ?? ""}</text>`,
    );
    for (const [column, cell] of row.entries()) {
      cells.push({ input: cell.data, left: lefts[column] ?? 0, top });
      labels.push(
        `<text x="${(lefts[column] ?? 0) + 120}" y="${top - 10}" fill="#B6B0D9" font-family="Helvetica, Arial, sans-serif" font-size="18">${widths[column]} px</text>`,
      );
    }
  }
  const height = PAD + rendered.length * rowHeight;
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${height}">${labels.join("")}</svg>`,
  );
  await sharp({ create: { width: total, height, channels: 3, background: GROUND } })
    .composite([...cells, { input: svg, left: 0, top: 0 }])
    .png()
    .toFile(output);
};
