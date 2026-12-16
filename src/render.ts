import { ordinal, PHOTO_HEIGHT_DEFAULT, rankNumber } from "./model";
import type { FormData, Rank } from "./model";
import { photoCrop } from "./crop";

import defaultPhotoBlueUrl from "../asset/parts/main_default/main_defalut_blue.png";
import defaultPhotoOrangeUrl from "../asset/parts/main_default/main_default_orange.png";
import noImageBlueUrl from "../asset/parts/noimage/noimage_blue.svg";
import noImageOrangeUrl from "../asset/parts/noimage/noimage_orange.svg";
import stickUrl from "../asset/parts/throwmolkky.png";
import upperLeftBlueUrl from "../asset/parts/frame/frame_upper_left_blue.svg";
import upperLeftOrangeUrl from "../asset/parts/frame/frame_upper_left_orange.svg";
import bottomRightBlueUrl from "../asset/parts/frame/frame_bottom_right_blue.svg";
import bottomRightOrangeUrl from "../asset/parts/frame/frame_bottom_right_orange.svg";
import headerLeftBlueUrl from "../asset/parts/header_footer/header_left_blue.svg";
import headerLeftOrangeUrl from "../asset/parts/header_footer/header_left_orange.svg";
import headerRightUrl from "../asset/parts/header_footer/header_right_common.svg";
import tournamentInfoBlueUrl from "../asset/parts/info/tournament_info_blue.svg";
import tournamentInfoOrangeUrl from "../asset/parts/info/tournament_info_orange.svg";
import footerLeftBlueUrl from "../asset/parts/header_footer/footer_left_blue.svg";
import footerLeftOrangeUrl from "../asset/parts/header_footer/footer_left_orange.svg";
import quoteStartUrl from "../asset/parts/quote_start.svg";
import quoteEndUrl from "../asset/parts/quote_end.svg";

export type Assets = {
  defaultPhoto: HTMLImageElement;
  noImage: HTMLImageElement;
  stick: HTMLImageElement;
  upperLeft: HTMLImageElement;
  bottomRight: HTMLImageElement;
  headerLeft: HTMLImageElement;
  headerRight: HTMLImageElement;
  tournamentInfo: HTMLImageElement;
  footerLeft: HTMLImageElement;
  quoteStart: HTMLImageElement;
  quoteEnd: HTMLImageElement;
  themeTextColor: "#aac5eb" | "#edc2a8";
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

const blueBackgrounds = new Set(["dark.png", "aurora.png", "blueblack.png"]);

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

export async function loadAssets(backgroundName: string): Promise<Assets> {
  const isBlue = blueBackgrounds.has(backgroundName);
  const [
    defaultPhoto,
    noImage,
    stick,
    upperLeft,
    bottomRight,
    headerLeft,
    headerRight,
    tournamentInfo,
    footerLeft,
    quoteStart,
    quoteEnd,
  ] = await Promise.all([
    loadImage(isBlue ? defaultPhotoBlueUrl : defaultPhotoOrangeUrl),
    loadImage(isBlue ? noImageBlueUrl : noImageOrangeUrl),
    loadImage(stickUrl),
    loadImage(isBlue ? upperLeftBlueUrl : upperLeftOrangeUrl),
    loadImage(isBlue ? bottomRightBlueUrl : bottomRightOrangeUrl),
    loadImage(isBlue ? headerLeftBlueUrl : headerLeftOrangeUrl),
    loadImage(headerRightUrl),
    loadImage(isBlue ? tournamentInfoBlueUrl : tournamentInfoOrangeUrl),
    loadImage(isBlue ? footerLeftBlueUrl : footerLeftOrangeUrl),
    loadImage(quoteStartUrl),
    loadImage(quoteEndUrl),
  ]);
  if (
    !defaultPhoto ||
    !noImage ||
    !stick ||
    !upperLeft ||
    !bottomRight ||
    !headerLeft ||
    !headerRight ||
    !tournamentInfo ||
    !footerLeft ||
    !quoteStart ||
    !quoteEnd
  ) {
    throw new Error("画像素材を読み込めませんでした。");
  }
  return {
    defaultPhoto,
    noImage,
    stick,
    upperLeft,
    bottomRight,
    headerLeft,
    headerRight,
    tournamentInfo,
    footerLeft,
    quoteStart,
    quoteEnd,
    themeTextColor: isBlue ? "#aac5eb" : "#edc2a8",
  };
}

const NO_LINE_START =
  "、。，．・：；？！‼⁇⁈⁉)]}〉》」』】〕〗〙〛）］｝’”ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々〻…‥,.;:!?%％";
const NO_LINE_END = "（［｛〈《「『【〔〖〘〚‘“([{";
const WORD_CHARACTER = /[\p{Script=Latin}\p{Number}\p{Mark}_]/u;
const WORD_JOINERS = new Set(["'", "’", "-", "‐", "‑", "."]);
const WORD_PREFIXES = new Set(["@", "#"]);

function isWordCharacter(char: string | undefined): char is string {
  return char !== undefined && WORD_CHARACTER.test(char);
}

function linesFor(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  typography = false,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const units: string[] = [];
    const characters = Array.from(paragraph);
    for (let index = 0; index < characters.length; ) {
      const char = characters[index] ?? "";
      const next = characters[index + 1];
      if (
        isWordCharacter(char) ||
        (WORD_PREFIXES.has(char) && isWordCharacter(next))
      ) {
        let word = "";
        if (WORD_PREFIXES.has(char)) {
          word += char;
          index++;
        }
        while (true) {
          const current = characters[index];
          if (!isWordCharacter(current)) break;
          word += current;
          index++;
        }
        while (true) {
          const joiner = characters[index];
          const joinedCharacter = characters[index + 1];
          if (
            joiner === undefined ||
            !WORD_JOINERS.has(joiner) ||
            !isWordCharacter(joinedCharacter)
          ) {
            break;
          }
          word += joiner + joinedCharacter;
          index += 2;
          while (true) {
            const current = characters[index];
            if (!isWordCharacter(current)) break;
            word += current;
            index++;
          }
        }
        units.push(word);
        continue;
      }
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
      index++;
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
  height: number,
) {
  const width = 1080;
  const source = photoCrop(image.naturalWidth, image.naturalHeight, crop, height);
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
  indent: number;
  align: "left" | "right";
};

function drawInfo(
  ctx: CanvasRenderingContext2D,
  assets: Assets,
  form: FormData,
  startY: number,
  maxHeight: number,
) {
  const rows: TextLine[] = [];
  let commentRange: { start: number; end: number } | null = null;
  const add = (
    text: string,
    size: number,
    weight = 500,
    family = "Noto Sans JP",
    gap = 6,
    typography = false,
    indent = 0,
    lineGap = gap,
    align: "left" | "right" = "left",
  ) => {
    if (!text.trim()) return;
    setFont(ctx, size, family, weight);
    const lines = linesFor(
      ctx,
      text,
      form.infoWidth - indent,
      typography,
    );
    for (const [index, line] of lines.entries()) {
      rows.push({
        text: line,
        size,
        family,
        weight,
        color: "#fffaf3",
        gap: index < lines.length - 1 ? lineGap : gap,
        indent,
        align,
      });
    }
  };
  add(form.title, 28, 700, "Noto Sans JP", 6, false, 0, 0);
  add(form.series.replace(/[ \t\u3000]+/g, "\n"), 21, 400);
  if (form.organizer.trim())
    add(`${form.organizer}`, 23, 500, "Noto Sans JP", 6, false, 0, 0);
  add(
    [form.date.replaceAll("-", "."), form.location].filter(Boolean).join(" "),
    23,
    500,
    "Noto Sans JP",
    6,
    false,
    0,
    0,
  );
  const participantUnit =
    form.eventType === "個人戦"
      ? "名"
      : ["チーム戦", "団体戦"].includes(form.eventType)
        ? "チーム"
        : "";
  const participantLabel = form.participants
    ? `${form.participants}${participantUnit}参加`
    : "";
  add([form.eventType, participantLabel].filter(Boolean).join("・"), 23);
  if (form.comment.trim()) {
    const lastInfoRow = rows.at(-1);
    if (lastInfoRow) lastInfoRow.gap += 36;
    const start = rows.length;
    add(form.comment, 29, 700, "Noto Serif JP", 8, true, 12);
    if (rows.length > start) commentRange = { start, end: rows.length };
    if (form.author.trim())
      add(`── ${form.author}`, 18, 400, "Noto Sans JP", 6, false, 0, 6, "right");
  }
  const rowY: number[] = [];
  const totalHeight = rows.reduce((sum, row, index) => {
    rowY[index] = sum;
    return sum + row.size * 1.3 + row.gap;
  }, 0);
  const scale = Math.min(1, maxHeight / Math.max(totalHeight, 1));
  const quoteSize = 36;
  ctx.save();
  ctx.translate(27, startY);
  ctx.scale(scale, scale);
  for (const [index, row] of rows.entries()) {
    const y = rowY[index] ?? 0;
    if (commentRange?.start === index) {
      ctx.drawImage(assets.quoteStart, 0, y - 38, quoteSize, quoteSize);
    }
    setFont(ctx, row.size, row.family, row.weight);
    ctx.fillStyle = row.color;
    ctx.textAlign = row.align;
    ctx.fillText(
      row.text,
      row.align === "right" ? form.infoWidth : row.indent,
      y,
      form.infoWidth - row.indent,
    );
    if (commentRange?.end === index + 1) {
      ctx.drawImage(
        assets.quoteEnd,
        form.infoWidth - 12,
        y + 4,
        quoteSize,
        quoteSize,
      );
    }
  }
  ctx.restore();
}

type DisplayRank = Rank & { place: number };
type RankLayout = {
  rank: DisplayRank;
  size: number;
  nameSize: number;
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
  const nameWidth = width - 122;
  setFont(ctx, size, "Noto Sans JP", 700);
  const widestName = Math.max(
    0,
    ...names.map((name) => ctx.measureText(name).width),
  );
  const nameSize =
    widestName > nameWidth ? (size * nameWidth) / widestName : size;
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
    nameSize * 1.2 * names.length + NAME_GAP * Math.max(0, names.length - 1);
  const height =
    Math.max(namesHeight + extra.length * 24, nameSize * 1.2) + 12;
  return {
    rank,
    size,
    nameSize,
    names,
    nameWidth,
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
  const { rank, size, nameSize, names, nameWidth, namesHeight, extra } = item;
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
    drawCenteredText(
      ctx,
      ordinal(rank.place),
      x + 100,
      y + nameSize * 0.6,
      100,
    );
  }
  ctx.textAlign = "left";
  names.forEach((name, index) => {
    setFont(ctx, nameSize, "Noto Sans JP", 700);
    drawCenteredText(
      ctx,
      name,
      x + 122,
      y + (index + 0.5) * nameSize * 1.2 + index * NAME_GAP,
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
  startY: number,
  maxHeight: number,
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
  const scale = Math.min(1, maxHeight / Math.max(totalHeight, 1));
  ctx.save();
  ctx.translate(rankX, startY);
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

function drawPointsNotice(
  ctx: CanvasRenderingContext2D,
  ranks: Rank[],
  themeTextColor: Assets["themeTextColor"],
) {
  const hasDisplayedPoints = ranks.some(
    (rank) =>
      rankNumber(rank) !== null &&
      rank.names.trim() &&
      rank.showPoints &&
      rank.points.trim(),
  );
  if (!hasDisplayedPoints) return;

  const notice =
    "表示ポイントは、「全国モルックカレンダーオープン大会ヒストリー」が独自に集計しているものであり開催された大会とは無関係のデータです。";
  const noticeWidth = 530;
  ctx.save();
  ctx.fillStyle = themeTextColor;
  ctx.textAlign = "right";
  setFont(ctx, 15, "Noto Sans JP", 400);
  linesFor(ctx, notice, noticeWidth, true).forEach((line, index) =>
    ctx.fillText(line, 1070, 1310 + index * 19, noticeWidth),
  );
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
  const photoOffset = form.photoHeight - PHOTO_HEIGHT_DEFAULT;
  const rankY = 670 + photoOffset;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.drawImage(background, 0, 0, 1080, 1350);
  ctx.drawImage(assets.headerLeft, 0, 46, 100, 16, 0, -10, 422, 81);
  ctx.drawImage(assets.headerRight, 0, 46, 100, 12, 650, -5, 430, 95);
  drawPhoto(
    ctx,
    photo ?? assets.defaultPhoto,
    photo ? crop : { x: 50, y: 50, zoom: 1 },
    form.photoHeight,
  );
  const tournamentInfoSize = 398;
  const tournamentInfoGap = 18;
  const tournamentInfoY =
    50 +
    form.photoHeight -
    tournamentInfoGap -
    (40.9375 / 75) * tournamentInfoSize;
  ctx.drawImage(
    assets.tournamentInfo,
    0,
    tournamentInfoY,
    tournamentInfoSize,
    tournamentInfoSize,
  );
  ctx.drawImage(assets.upperLeft, 26, 70, 53, 53);
  ctx.drawImage(assets.bottomRight, 1002, form.photoHeight - 26.5, 53, 53);
  ctx.drawImage(assets.stick, 895, 58, 160, 160);
  if (!photo) {
    ctx.drawImage(
      assets.noImage,
      450,
      242 + photoOffset,
      180,
      180,
    );
    ctx.fillStyle = assets.themeTextColor;
    ctx.textAlign = "center";
    setFont(ctx, 30, "Noto Sans JP", 400);
    ctx.fillText("NO IMAGE", 540, 430 + photoOffset);
    ctx.textAlign = "left";
  }
  drawInfo(ctx, assets, form, rankY, 1300 - rankY);
  drawRanks(ctx, form.ranks, form.infoWidth, rankY, 1300 - rankY);
  ctx.drawImage(assets.footerLeft, 0, 1154, 345, 345);
  drawPointsNotice(ctx, form.ranks, assets.themeTextColor);
}
