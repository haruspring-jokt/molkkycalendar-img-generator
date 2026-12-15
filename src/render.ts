import { ordinal, rankNumber } from "./model";
import type { FormData, Rank } from "./model";
import { photoCrop } from "./crop";

import defaultPhotoUrl from "../asset/parts/main_default.png";
import noImageUrl from "../asset/parts/noimage.svg";
import stickUrl from "../asset/parts/throwmolkky.png";
import upperLeftUrl from "../asset/parts/frame_upper_left.svg";
import bottomRightUrl from "../asset/parts/frame_bottom_right.svg";

export type Assets = {
  defaultPhoto: HTMLImageElement;
  noImage: HTMLImageElement;
  stick: HTMLImageElement;
  upperLeft: HTMLImageElement;
  bottomRight: HTMLImageElement;
};

export type Crop = { x: number; y: number; zoom: number };

const backgroundUrls: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>("../asset/background/*.png", {
      eager: true,
      query: "?url",
      import: "default",
    }),
  ).map(([path, url]) => [path.substring(path.lastIndexOf("/") + 1), url]),
);

export const backgroundNames = Object.keys(backgroundUrls).sort();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("画像素材を読み込めませんでした。"));
    image.src = url;
  });
}

export async function loadBackground(name: string): Promise<HTMLImageElement> {
  const url = backgroundUrls[name];
  if (!url)
    throw new Error(
      `背景画像「${name}」が見つかりません。別の背景を選択してください。`,
    );
  try {
    return await loadImage(url);
  } catch {
    throw new Error(`背景画像「${name}」を読み込めませんでした。`);
  }
}

export async function loadAssets(): Promise<Assets> {
  const [defaultPhoto, noImage, stick, upperLeft, bottomRight] =
    await Promise.all([
      loadImage(defaultPhotoUrl),
      loadImage(noImageUrl),
      loadImage(stickUrl),
      loadImage(upperLeftUrl),
      loadImage(bottomRightUrl),
    ]);
  if (!defaultPhoto || !noImage || !stick || !upperLeft || !bottomRight) {
    throw new Error("画像素材を読み込めませんでした。");
  }
  return { defaultPhoto, noImage, stick, upperLeft, bottomRight };
}

const NO_LINE_START =
  "、。，．・：；？！‼⁇⁈⁉)]}〉》」』】〕〗〙〛）］｝’”ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々〻…‥,.;:!?%％";
const NO_LINE_END = "（［｛〈《「『【〔〖〘〚‘“([{";

function linesFor(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  typography = false,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const units: string[] = [];
    for (const char of paragraph) {
      const previous = units.at(-1);
      const previousEnd = previous?.trimEnd().at(-1);
      if (
        typography &&
        previous !== undefined &&
        (NO_LINE_START.includes(char) ||
          /\s|\p{Mark}/u.test(char) ||
          (previousEnd && NO_LINE_END.includes(previousEnd)))
      ) {
        units[units.length - 1] = previous + char;
      } else {
        units.push(char);
      }
    }
    let line = "";
    for (const unit of units) {
      if (line && ctx.measureText(line + unit).width > width) {
        lines.push(line);
        line = unit;
      } else {
        line += unit;
      }
    }
    lines.push(line);
  }
  return lines;
}

function setFont(
  ctx: CanvasRenderingContext2D,
  size: number,
  family: string,
  weight = 700,
  italic = false,
) {
  ctx.font = `${italic ? "italic " : ""}${weight} ${size}px "${family}"`;
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  crop: Crop,
) {
  const width = 1080;
  const height = 607.5;
  const source = photoCrop(image.naturalWidth, image.naturalHeight, crop);
  ctx.drawImage(
    image,
    source.x,
    source.y,
    source.width,
    source.height,
    0,
    50,
    width,
    height,
  );
}

type TextLine = {
  text: string;
  size: number;
  family: string;
  weight: number;
  color: string;
  gap: number;
};

function drawInfo(ctx: CanvasRenderingContext2D, form: FormData) {
  const rows: TextLine[] = [];
  const add = (
    text: string,
    size: number,
    weight = 500,
    family = "Noto Sans JP",
    gap = 6,
    typography = false,
  ) => {
    if (!text.trim()) return;
    setFont(ctx, size, family, weight);
    for (const line of linesFor(ctx, text, form.infoWidth, typography)) {
      rows.push({ text: line, size, family, weight, color: "#fffaf3", gap });
    }
  };
  add(form.title, 28, 700);
  add(form.series.replace(/[ \t\u3000]+/g, "\n"), 21, 400);
  if (form.organizer.trim())
    add(`by ${form.organizer}`, 23, 500, "Noto Sans JP", 15);
  add(
    [form.date.replaceAll("-", "."), form.location].filter(Boolean).join(" "),
    23,
  );
  add(
    [form.eventType, form.participants ? `${form.participants}名参加` : ""]
      .filter(Boolean)
      .join("・"),
    23,
  );
  if (form.comment.trim()) {
    const lastInfoRow = rows.at(-1);
    if (lastInfoRow) lastInfoRow.gap += 24;
    add(`“ ${form.comment} ”`, 29, 700, "Noto Serif JP", 8, true);
    if (form.author.trim()) add(`── Comment by ${form.author}`, 18, 400);
  }
  const totalHeight = rows.reduce(
    (sum, row) => sum + row.size * 1.3 + row.gap,
    0,
  );
  const scale = Math.min(1, 550 / Math.max(totalHeight, 1));
  ctx.save();
  ctx.translate(27, 755);
  ctx.scale(scale, scale);
  let y = 0;
  for (const row of rows) {
    setFont(ctx, row.size, row.family, row.weight);
    ctx.fillStyle = row.color;
    ctx.fillText(row.text, 0, y, form.infoWidth);
    y += row.size * 1.3 + row.gap;
  }
  ctx.restore();
}

type DisplayRank = Rank & { place: number };
type RankLayout = {
  rank: DisplayRank;
  size: number;
  names: string[];
  nameWidth: number;
  namesHeight: number;
  extra: string[];
  height: number;
};

const NAME_GAP = 8;

function rankLayout(
  ctx: CanvasRenderingContext2D,
  rank: DisplayRank,
  width: number,
): RankLayout {
  const size =
    rank.place === 1 ? 70 : rank.place === 2 ? 52 : rank.place <= 4 ? 32 : 26;
  const names = rank.names.split("\n").filter((name) => name.trim());
  setFont(ctx, 19, "Noto Sans JP", 500);
  const detail = [
    rank.showPoints && rank.points.trim() ? `${rank.points} Pts.` : "",
    rank.showAffiliation ? rank.affiliation : "",
    rank.showArea ? rank.area : "",
  ]
    .filter((value) => value.trim())
    .join(" / ");
  const extra = detail ? linesFor(ctx, detail, width - 122) : [];
  const namesHeight =
    size * 1.2 * names.length + NAME_GAP * Math.max(0, names.length - 1);
  const height = Math.max(namesHeight + extra.length * 24, size * 1.2) + 12;
  return {
    rank,
    size,
    names,
    nameWidth: width - 122,
    namesHeight,
    extra,
    height,
  };
}

function drawCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  centerY: number,
  maxWidth?: number,
) {
  const metrics = ctx.measureText(text);
  ctx.fillText(
    text,
    x,
    centerY +
      (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2,
    maxWidth,
  );
}

function drawRank(
  ctx: CanvasRenderingContext2D,
  item: RankLayout,
  x: number,
  y: number,
  showPlace: boolean,
) {
  const { rank, size, names, nameWidth, namesHeight, extra } = item;
  ctx.fillStyle = rank.highlighted ? "#cffe00" : "#fffaf3";
  ctx.textBaseline = "alphabetic";
  if (showPlace) {
    setFont(
      ctx,
      rank.place === 1 ? 53 : rank.place === 2 ? 38 : size,
      "Chakra Petch",
      700,
      true,
    );
    ctx.textAlign = "right";
    drawCenteredText(ctx, ordinal(rank.place), x + 100, y + size * 0.6, 100);
  }
  ctx.textAlign = "left";
  names.forEach((name, index) => {
    setFont(ctx, size, "Noto Sans JP", 700);
    const width = ctx.measureText(name).width;
    if (width > nameWidth)
      setFont(ctx, (size * nameWidth) / width, "Noto Sans JP", 700);
    drawCenteredText(
      ctx,
      name,
      x + 122,
      y + (index + 0.5) * size * 1.2 + index * NAME_GAP,
      nameWidth,
    );
  });
  ctx.textBaseline = "top";
  setFont(ctx, 19, "Noto Sans JP", 500);
  extra.forEach((line, index) =>
    ctx.fillText(line, x + 122, y + namesHeight + index * 24),
  );
}

function drawRanks(
  ctx: CanvasRenderingContext2D,
  ranks: Rank[],
  infoWidth: number,
) {
  const rankX = 27 + infoWidth + 28;
  const rankWidth = 1035 - rankX;
  const populated: DisplayRank[] = ranks
    .flatMap((rank) => {
      const place = rankNumber(rank);
      return place !== null && rank.names.trim() ? [{ ...rank, place }] : [];
    })
    .sort((a, b) => a.place - b.place);
  const high = populated
    .filter((rank) => rank.place < 9)
    .map((rank) => rankLayout(ctx, rank, rankWidth));
  const low = populated.filter((rank) => rank.place >= 9);
  const twoColumns =
    low.length > 1 &&
    new Set(low.map((rank) => rank.place)).size === low.length &&
    low.every(
      (rank) =>
        rank.names.trim().split("\n").length === 1 &&
        !(rank.showPoints && rank.points.trim()) &&
        !(rank.showAffiliation && rank.affiliation.trim()) &&
        !(rank.showArea && rank.area.trim()),
    );
  const lowItems = low.map((rank) =>
    rankLayout(ctx, rank, twoColumns ? rankWidth / 2 : rankWidth),
  );
  const split = Math.ceil(lowItems.length / 2);
  const left = twoColumns ? lowItems.slice(0, split) : lowItems;
  const right = twoColumns ? lowItems.slice(split) : [];
  const sum = (items: RankLayout[]) =>
    items.reduce((height, item) => height + item.height, 0);
  const totalHeight = sum(high) + Math.max(sum(left), sum(right));
  const scale = Math.min(1, 610 / Math.max(totalHeight, 1));
  ctx.save();
  ctx.translate(rankX, 690);
  ctx.scale(scale, scale);
  const drawnPlaces = new Set<number>();
  const drawItem = (item: RankLayout, x: number, y: number) => {
    drawRank(ctx, item, x, y, !drawnPlaces.has(item.rank.place));
    drawnPlaces.add(item.rank.place);
  };
  let y = 0;
  for (const item of high) {
    drawItem(item, 0, y);
    y += item.height;
  }
  let leftY = y;
  for (const item of left) {
    drawItem(item, 0, leftY);
    leftY += item.height;
  }
  for (const item of right) {
    drawItem(item, rankWidth / 2, y);
    y += item.height;
  }
  ctx.restore();
}

export function renderImage(
  canvas: HTMLCanvasElement,
  assets: Assets,
  background: HTMLImageElement,
  form: FormData,
  photo: HTMLImageElement | null,
  crop: Crop,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("画像の描画を開始できませんでした。");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.drawImage(background, 0, 0, 1080, 1350);
  drawPhoto(
    ctx,
    photo ?? assets.defaultPhoto,
    photo ? crop : { x: 50, y: 50, zoom: 1 },
  );
  ctx.drawImage(assets.upperLeft, 26, 70, 53, 53);
  ctx.drawImage(assets.bottomRight, 1002, 581, 53, 53);
  ctx.drawImage(assets.stick, 895, 58, 160, 160);
  if (!photo) {
    ctx.drawImage(assets.noImage, 450, 242, 180, 180);
    ctx.fillStyle = "#edc2a8";
    ctx.textAlign = "center";
    setFont(ctx, 30, "Noto Sans JP", 400);
    ctx.fillText("NO IMAGE", 540, 430);
    ctx.textAlign = "left";
  }
  drawInfo(ctx, form);
  drawRanks(ctx, form.ranks, form.infoWidth);
}
