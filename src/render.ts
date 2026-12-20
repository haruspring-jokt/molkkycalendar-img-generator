import { ordinal, PHOTO_HEIGHT_DEFAULT, rankNumber } from "./model";
import type { FormData, Player, Rank } from "./model";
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
import matchInfoBlueUrl from "../asset/parts/info/match_info_blue.svg";
import matchInfoOrangeUrl from "../asset/parts/info/match_info_orange.svg";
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
  matchInfo: HTMLImageElement;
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

const blueBackgrounds = new Set([
  "dark.png",
  "aurora.png",
  "blueblack.png",
  "forest.png",
]);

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
    matchInfo,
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
    loadImage(isBlue ? matchInfoBlueUrl : matchInfoOrangeUrl),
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
    !matchInfo ||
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
    matchInfo,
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
  includeMetadata = true,
  includeComment = true,
  width = form.infoWidth,
  x = 27,
  metadataGroup: "all" | "left" | "right" = "all",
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
    const lines = linesFor(ctx, text, width - indent, typography);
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
  if (includeMetadata) {
    if (metadataGroup !== "right") {
      add(form.title, 28, 700, "Noto Sans JP", 6, false, 0, 0);
      add(form.series.replace(/[ \t\u3000]+/g, "\n"), 21, 400);
    }
    if (metadataGroup !== "left") {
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
    }
  }
  if (includeComment && form.comment.trim()) {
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
  if (commentRange) {
    const commentY = rowY[commentRange.start] ?? 0;
    const offset = maxHeight / scale - totalHeight;
    for (let index = commentRange.start; index < rowY.length; index++) {
      rowY[index] = (rowY[index] ?? commentY) + offset;
    }
  }
  const quoteSize = 36;
  ctx.save();
  ctx.translate(x, startY);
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
      row.align === "right" ? width : row.indent,
      y,
      width - row.indent,
    );
    if (commentRange?.end === index + 1) {
      ctx.drawImage(
        assets.quoteEnd,
        width - 12,
        y + 4,
        quoteSize,
        quoteSize,
      );
    }
  }
  ctx.restore();
  return totalHeight * scale;
}

function drawSinglePlaceInfo(
  ctx: CanvasRenderingContext2D,
  assets: Assets,
  form: FormData,
  startY: number,
  maxHeight: number,
) {
  const columnGap = 32;
  const columnWidth = (1026 - columnGap) / 2;
  const rightX = 27 + columnWidth + columnGap;
  const leftHeight = drawInfo(
    ctx,
    assets,
    form,
    startY,
    maxHeight,
    true,
    false,
    columnWidth,
    27,
    "left",
  );
  const rightHeight = drawInfo(
    ctx,
    assets,
    form,
    startY,
    maxHeight,
    true,
    false,
    columnWidth,
    rightX,
    "right",
  );
  return Math.max(leftHeight, rightHeight);
}

function drawGameType(ctx: CanvasRenderingContext2D, form: FormData, centerY: number) {
  const gameType =
    form.gameType === "その他"
      ? form.gameTypeOther
      : form.gameType === "ベストX"
        ? `ベスト${form.gameTypeBestOf.trim() || "X"}`
        : form.gameType;
  const englishLabel: Record<string, string> = {
    決勝: "FINAL",
    準決勝: "SEMI-FINAL",
    準々決勝: "QUARTER-FINAL",
    練習試合: "PRACTICE MATCH",
    "ベストX": form.gameTypeBestOf.trim()
      ? `BEST ${form.gameTypeBestOf.trim()}`
      : "BEST",
  };
  const title = gameType;
  const maxWidth = 1026 - form.matchInfoWidth;
  const x = 27 + form.matchInfoWidth;
  setFont(ctx, 78, "Noto Sans JP", 700);
  const measuredWidth = ctx.measureText(title).width;
  const titleSize =
    measuredWidth > maxWidth ? (78 * maxWidth) / measuredWidth : 78;
  const subtitle =
    form.gameType === "その他"
      ? form.gameTypeSubtitle
      : englishLabel[form.gameType] ?? "MATCH";
  const subtitleWithCondition = [subtitle, form.victoryCondition.trim()]
    .filter(Boolean)
    .join(" | ");
  let size = 20;
  setFont(ctx, size, "Noto Sans JP", 400);
  let lines = linesFor(ctx, subtitleWithCondition, maxWidth, true);
  if (lines.length > 2 || lines.some((line) => ctx.measureText(line).width > maxWidth)) {
    let low = 0;
    let high = size;
    for (let i = 0; i < 30; i++) {
      const candidate = (low + high) / 2;
      setFont(ctx, candidate, "Noto Sans JP", 400);
      const candidateLines = linesFor(ctx, subtitleWithCondition, maxWidth, true);
      if (candidateLines.length <= 2 && candidateLines.every((line) => ctx.measureText(line).width <= maxWidth)) {
        low = candidate;
      } else {
        high = candidate;
      }
    }
    size = low;
    setFont(ctx, size, "Noto Sans JP", 400);
    lines = linesFor(ctx, subtitleWithCondition, maxWidth, true);
  }
  const height = 88 + (lines.length - 1) * size * 1.2 + size;
  const y = centerY - height / 2;
  ctx.save();
  ctx.fillStyle = "#fffaf3";
  ctx.textAlign = "left";
  setFont(ctx, titleSize, "Noto Sans JP", 700);
  ctx.fillText(title, x, y, maxWidth);
  setFont(ctx, size, "Noto Sans JP", 400);
  lines.forEach((line, index) => ctx.fillText(line, x, y + 88 + index * size * 1.2, maxWidth));
  ctx.restore();
  return height;
}

function drawFitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  centerY: number,
  width: number,
  size: number,
  minSize: number,
  align: CanvasTextAlign = "left",
  color = "#fffaf3",
  family = "Noto Sans JP",
) {
  if (!text.trim()) return;
  const line = text.replaceAll("\n", " ");
  const fittedSize = fitTextSize(ctx, line, width, size, minSize, family);
  setFont(ctx, fittedSize, family, 700);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  drawCenteredText(ctx, line, x, centerY, width);
}

function fitTextSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  size: number,
  minSize: number,
  family: string,
) {
  setFont(ctx, size, family, 700);
  const textWidth = ctx.measureText(text.replaceAll("\n", " ")).width;
  return textWidth > width ? Math.max(minSize, size * width / textWidth) : size;
}

function drawMatchPlayers(
  ctx: CanvasRenderingContext2D,
  players: Player[],
  y: number,
  scale: number,
) {
  ctx.save();
  if (players.length === 2) {
    const [left, right] = players;
    if (left && right) {
      const winnerColor = (player: Player) =>
        player.outcome === "WIN" ? "#cffe00" : "#fffaf3";
      const measure = (text: string, size: number, family: string) => {
        setFont(ctx, size, family, 700);
        return ctx.measureText(text.replaceAll("\n", " ")).width;
      };
      const nameWidth = (player: Player) =>
        Math.max(measure(player.name, 64, "Noto Sans JP"), 1);
      const scoreWidth = (player: Player) =>
        Math.max(
          measure(player.sets, 122, "Chakra Petch"),
          measure(player.outcome, 20, "Chakra Petch"),
          60,
        );
      const gap = 32;
      const centerSpaceWidth = 78;
      const availableWidth = 1026 - gap * 2 - centerSpaceWidth;
      const leftScoreWidth = Math.min(scoreWidth(left), availableWidth / 4);
      const rightScoreWidth = Math.min(scoreWidth(right), availableWidth / 4);
      const leftNaturalWidth = nameWidth(left);
      const rightNaturalWidth = nameWidth(right);
      const leftSpaceEdge = 540 - centerSpaceWidth / 2;
      const rightSpaceEdge = 540 + centerSpaceWidth / 2;
      const leftScoreX = leftSpaceEdge - leftScoreWidth / 2;
      const rightScoreX = rightSpaceEdge + rightScoreWidth / 2;
      const leftNameX = leftSpaceEdge - leftScoreWidth - gap;
      const rightNameX = rightSpaceEdge + rightScoreWidth + gap;
      const leftWidth = Math.min(leftNaturalWidth, leftNameX - 27);
      const rightWidth = Math.min(rightNaturalWidth, 1053 - rightNameX);
      const detailsCenter = (player: Player, width: number) => {
        if (!player.name.trim()) return 53;
        const nameSize = fitTextSize(ctx, player.name, width, 64, 1, "Noto Sans JP");
        return 53 + (nameSize + 19) / 2 + 8;
      };
      drawFitText(ctx, left.name, leftNameX, y + 53, leftWidth, 64, 1, "right", winnerColor(left));
      drawFitText(ctx, left.details, leftNameX, y + detailsCenter(left, leftWidth), leftWidth, 19, 1, "right");
      drawFitText(ctx, left.sets, leftScoreX, y + 53, leftScoreWidth, 122, 1, "center", winnerColor(left), "Chakra Petch");
      drawFitText(ctx, left.outcome.toUpperCase(), leftScoreX, y + 120, leftScoreWidth, 20, 1, "center", winnerColor(left), "Chakra Petch");
      drawFitText(ctx, right.sets, rightScoreX, y + 53, rightScoreWidth, 122, 1, "center", winnerColor(right), "Chakra Petch");
      drawFitText(ctx, right.outcome.toUpperCase(), rightScoreX, y + 120, rightScoreWidth, 20, 1, "center", winnerColor(right), "Chakra Petch");
      drawFitText(ctx, right.name, rightNameX, y + 53, rightWidth, 64, 1, "left", winnerColor(right));
      drawFitText(ctx, right.details, rightNameX, y + detailsCenter(right, rightWidth), rightWidth, 19, 1);
    }
  } else {
    const rowHeight = 76;
    setFont(ctx, 38, "Noto Sans JP", 700);
    const naturalNameWidth = Math.max(
      1,
      ...players.map((player) => ctx.measureText(player.name).width),
    );
    setFont(ctx, 48, "Chakra Petch", 700);
    const naturalScoreWidth = Math.max(
      60,
      ...players.map((player) => ctx.measureText(player.sets).width),
    );
    const gap = 24;
    const scoreWidth = Math.min(naturalScoreWidth, 200);
    const nameWidth = Math.min(naturalNameWidth, 1026 - gap - scoreWidth);
    const nameX = (1080 - nameWidth - gap - scoreWidth) / 2;
    const scoreX = nameX + nameWidth + gap + scoreWidth / 2;
    ctx.translate(540, y);
    ctx.scale(scale, scale);
    ctx.translate(-540, 0);
    players.forEach((player, index) => {
      const rowY = index * rowHeight;
      const nameColor = player.outcome === "WIN" ? "#cffe00" : "#fffaf3";
      setFont(ctx, 16, "Noto Sans JP", 700);
      const detailsWidth = ctx.measureText(player.details).width;
      const detailsX = Math.max(27, Math.min(nameX, nameX + nameWidth - detailsWidth));
      drawFitText(ctx, player.name, nameX, rowY + 25, nameWidth, 38, 1, "left", nameColor);
      drawFitText(ctx, player.details, detailsX, rowY + 53, nameX + nameWidth - detailsX, 16, 1);
      drawFitText(ctx, player.sets, scoreX, rowY + 22, scoreWidth, 48, 1, "center", nameColor, "Chakra Petch");
      drawFitText(ctx, player.outcome.toUpperCase(), scoreX, rowY + 56, scoreWidth, 16, 1, "center", nameColor, "Chakra Petch");
    });
  }
  ctx.restore();
}

function matchPlayerBounds(players: Player[]): { top: number; bottom: number } {
  let top = Infinity;
  let bottom = -Infinity;
  const include = (text: string, center: number, size: number) => {
    if (!text.trim()) return;
    top = Math.min(top, center - size / 2);
    bottom = Math.max(bottom, center + size / 2);
  };
  players.forEach((player, index) => {
    if (players.length === 2) {
      include(player.name, 53, 64);
      include(player.details, player.name.trim() ? 102.5 : 53, 19);
      include(player.sets, 53, 122);
      include(player.outcome, 120, 20);
    } else {
      const y = index * 76;
      include(player.name, y + 25, 38);
      include(player.details, y + 53, 16);
      include(player.sets, y + 22, 48);
      include(player.outcome, y + 56, 16);
    }
  });
  return Number.isFinite(top) ? { top, bottom } : { top: 0, bottom: 0 };
}

function drawBottomComment(
  ctx: CanvasRenderingContext2D,
  assets: Assets,
  form: FormData,
  topLimit: number,
) {
  if (!form.comment.trim()) return 0;
  const width = 1014;
  const maxHeight = 1300 - topLimit;
  let size = 29;
  let lines: string[] = [];
  let lineHeight = 0;
  let authorSize = 18;
  let height = 0;
  for (let attempt = 0; attempt < 30; attempt++) {
    setFont(ctx, size, "Noto Serif JP", 700);
    lines = linesFor(ctx, form.comment, width, true);
    lineHeight = size * 1.3 + 8 * (size / 29);
    authorSize = 18 * (size / 29);
    height =
      Math.max(lines.length * lineHeight, (lines.length - 1) * lineHeight + 36 * (size / 29)) +
      (form.author.trim() ? authorSize * 1.5 : 0);
    if (height <= maxHeight) break;
    size *= Math.max(0.25, (maxHeight / height) * 0.95);
  }
  const startY = 1300 - height;
  const quoteSize = 36 * (size / 29);
  ctx.save();
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#fffaf3";
  ctx.drawImage(assets.quoteStart, 27, startY - quoteSize, quoteSize, quoteSize);
  setFont(ctx, size, "Noto Serif JP", 700);
  lines.forEach((line, index) =>
    ctx.fillText(line, 39, startY + index * lineHeight, width),
  );
  ctx.drawImage(
    assets.quoteEnd,
    1053 - quoteSize,
    startY + (lines.length - 1) * lineHeight + 4 * (size / 29),
    quoteSize,
    quoteSize,
  );
  if (form.author.trim()) {
    ctx.textAlign = "right";
    setFont(ctx, authorSize, "Noto Sans JP", 400);
    ctx.fillText(`── ${form.author}`, 1053, startY + lines.length * lineHeight, 1026);
  }
  ctx.restore();
  return startY - quoteSize;
}

type DisplayRank = Rank & { place: number | null; label: string; key: string };
type RankLayout = {
  rank: DisplayRank;
  size: number;
  labelWidth: number;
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
  spacious = false,
  singlePlace = false,
  stacked = false,
): RankLayout {
  const size =
    rank.place === 1 || singlePlace ? 70 : rank.place === 2 || spacious ? 52 : rank.place !== null && rank.place <= 4 ? 32 : 26;
  const names = rank.names.split("\n").filter((name) => name.trim());
  const labelSize = size === 70 ? 53 : size === 52 ? 38 : size;
  setFont(ctx, labelSize, rank.place === null ? "Noto Sans JP" : "Chakra Petch", 700, rank.place !== null);
  const labelWidth = rank.place === null
    ? Math.max(100, Math.min(width * 0.45, ctx.measureText(rank.label).width))
    : 100;
  const nameWidth = stacked ? width : width - labelWidth - 22;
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
  const extra = detail ? linesFor(ctx, detail, nameWidth) : [];
  const namesHeight =
    nameSize * 1.2 * names.length + NAME_GAP * Math.max(0, names.length - 1);
  const height =
    Math.max(namesHeight + extra.length * 24, nameSize * 1.2) + 12;
  return {
    rank,
    size,
    labelWidth,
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
  const { rank, size, labelWidth, nameSize, names, nameWidth, namesHeight, extra } = item;
  ctx.fillStyle = rank.highlighted ? "#cffe00" : "#fffaf3";
  ctx.textBaseline = "alphabetic";
  if (showPlace) {
    setFont(
      ctx,
      size === 70 ? 53 : size === 52 ? 38 : size,
      rank.place === null ? "Noto Sans JP" : "Chakra Petch",
      700,
      rank.place !== null,
    );
    if (rank.place === null) {
      const labelWidthAtSize = ctx.measureText(rank.label).width;
      if (labelWidthAtSize > labelWidth) {
        setFont(ctx, (size === 70 ? 53 : size === 52 ? 38 : size) * labelWidth / labelWidthAtSize, "Noto Sans JP", 700);
      }
    }
    ctx.textAlign = "right";
    drawCenteredText(
      ctx,
      rank.label,
      x + labelWidth,
      y + nameSize * 0.6,
      labelWidth,
    );
  }
  ctx.textAlign = "left";
  names.forEach((name, index) => {
    setFont(ctx, nameSize, "Noto Sans JP", 700);
    drawCenteredText(
      ctx,
      name,
      x + labelWidth + 22,
      y + (index + 0.5) * nameSize * 1.2 + index * NAME_GAP,
      nameWidth,
    );
  });
  ctx.textBaseline = "top";
  setFont(ctx, 19, "Noto Sans JP", 500);
  extra.forEach((line, index) =>
    ctx.fillText(line, x + labelWidth + 22, y + namesHeight + index * 24),
  );
}

function displayedRanks(ranks: Rank[]): DisplayRank[] {
  return ranks
    .flatMap((rank) => {
      const place = rankNumber(rank);
      const customLabel = rank.customRank?.trim() ?? "";
      if (!rank.names.trim() || (place === null && !customLabel)) return [];
      return [{
        ...rank,
        place,
        label: place === null ? customLabel : ordinal(place),
        key: place === null ? `text:${customLabel}` : `number:${place}`,
      }];
    })
    .sort((a, b) => a.place === null ? (b.place === null ? 0 : 1) : b.place === null ? -1 : a.place - b.place);
}

function drawRanks(
  ctx: CanvasRenderingContext2D,
  populated: DisplayRank[],
  infoWidth: number,
  startY: number,
  maxHeight: number,
) {
  const rankX = 27 + infoWidth + 28;
  const rankWidth = 1035 - rankX;
  const highRanks = populated.filter((rank) => rank.place !== null && rank.place < 9);
  const low = populated.filter((rank) => rank.place === null || rank.place >= 9);
  const singlePlace = new Set(populated.map((rank) => rank.key)).size === 1;
  const twoColumns =
    low.length > 1 &&
    new Set(low.map((rank) => rank.place)).size === low.length &&
    low.every(
      (rank) =>
        rank.place !== null &&
        rank.names.trim().split("\n").length === 1 &&
        !(rank.showPoints && rank.points.trim()) &&
        !(rank.showAffiliation && rank.affiliation.trim()) &&
        !(rank.showArea && rank.area.trim()),
    );
  const sum = (items: RankLayout[]) =>
    items.reduce((height, item) => height + item.height, 0);
  const layout = (spacious: boolean) => {
    const high = highRanks.map((rank) => rankLayout(ctx, rank, rankWidth, spacious, singlePlace));
    const lowItems = low.map((rank) =>
      rankLayout(ctx, rank, twoColumns ? rankWidth / 2 : rankWidth, spacious, singlePlace),
    );
    const split = Math.ceil(lowItems.length / 2);
    const left = twoColumns ? lowItems.slice(0, split) : lowItems;
    const right = twoColumns ? lowItems.slice(split) : [];
    return { high, left, right, totalHeight: sum(high) + Math.max(sum(left), sum(right)) };
  };
  const spaciousLayout = layout(true);
  const { high, left, right, totalHeight } =
    spaciousLayout.totalHeight <= maxHeight ? spaciousLayout : layout(false);
  const availableHeight = Math.max(0, maxHeight);
  const scale = Math.min(1, availableHeight / Math.max(totalHeight, 1));
  ctx.save();
  ctx.translate(rankX, startY + (availableHeight - totalHeight * scale) / 2);
  ctx.scale(scale, scale);
  const drawnPlaces = new Set<string>();
  const drawItem = (item: RankLayout, x: number, y: number) => {
    drawRank(ctx, item, x, y, !drawnPlaces.has(item.rank.key));
    drawnPlaces.add(item.rank.key);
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

function drawSinglePlace(
  ctx: CanvasRenderingContext2D,
  ranks: DisplayRank[],
  top: number,
  bottom: number,
) {
  const first = ranks[0];
  if (!first) return;
  const width = 1026;
  const items = ranks.map((rank) => rankLayout(ctx, rank, width, false, true, true));
  const labelHeight = 53 * 1.2 + 12;
  const totalHeight = labelHeight + items.reduce((sum, item) => sum + item.height, 0);
  const availableHeight = Math.max(0, bottom - top);
  const scale = Math.min(1, availableHeight / totalHeight);
  ctx.save();
  ctx.translate(540, top + (availableHeight - totalHeight * scale) / 2);
  ctx.scale(scale, scale);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = first.highlighted ? "#cffe00" : "#fffaf3";
  const family = first.place === null ? "Noto Sans JP" : "Chakra Petch";
  setFont(ctx, 53, family, 700, first.place !== null);
  const labelWidth = ctx.measureText(first.label).width;
  if (labelWidth > width) {
    setFont(ctx, 53 * width / labelWidth, family, 700, first.place !== null);
  }
  drawCenteredText(ctx, first.label, 0, 53 * 0.6, width);
  let y = labelHeight;
  for (const item of items) {
    ctx.fillStyle = item.rank.highlighted ? "#cffe00" : "#fffaf3";
    item.names.forEach((name, index) => {
      setFont(ctx, item.nameSize, "Noto Sans JP", 700);
      ctx.textBaseline = "alphabetic";
      drawCenteredText(ctx, name, 0, y + (index + 0.5) * item.nameSize * 1.2 + index * NAME_GAP, width);
    });
    setFont(ctx, 19, "Noto Sans JP", 500);
    ctx.textBaseline = "top";
    item.extra.forEach((line, index) =>
      ctx.fillText(line, 0, y + item.namesHeight + index * 24, width),
    );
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
      (rankNumber(rank) !== null || Boolean(rank.customRank?.trim())) &&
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
  logo: HTMLImageElement | null = null,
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
    form.mode === "match" ? assets.matchInfo : assets.tournamentInfo,
    0,
    tournamentInfoY,
    tournamentInfoSize,
    tournamentInfoSize,
  );
  ctx.drawImage(assets.upperLeft, 26, 70, 53, 53);
  ctx.drawImage(assets.bottomRight, 1002, form.photoHeight - 26.5, 53, 53);
  if (logo) {
    const size = 160 * form.logoScale / 100;
    const scale = Math.min(size / logo.naturalWidth, size / logo.naturalHeight);
    const width = logo.naturalWidth * scale;
    const height = logo.naturalHeight * scale;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.drawImage(logo, 1055 - width, 70, width, height);
    ctx.restore();
  } else {
    ctx.drawImage(assets.stick, 895, 58, 160, 160);
  }
  if (!photo) {
    const noImageOffset = photoOffset / 2;
    ctx.drawImage(
      assets.noImage,
      450,
      242 + noImageOffset,
      180,
      180,
    );
    ctx.fillStyle = assets.themeTextColor;
    ctx.textAlign = "center";
    setFont(ctx, 30, "Noto Sans JP", 400);
    ctx.fillText("NO IMAGE", 540, 430 + noImageOffset);
    ctx.textAlign = "left";
  }
  if (form.mode === "match") {
    const infoHeight = drawInfo(
      ctx,
      assets,
      form,
      rankY,
      290,
      true,
      false,
      form.matchInfoWidth,
    );
    const gameHeight = drawGameType(ctx, form, rankY + infoHeight / 2);
    const upperBottom = rankY + Math.max(infoHeight, 124, gameHeight + 10);
    const hasComment = Boolean(form.comment.trim());
    const lowerTop = hasComment ? drawBottomComment(ctx, assets, form, 1100) : 1325;
    const availableHeight = lowerTop - upperBottom - 32;
    const bounds = matchPlayerBounds(form.players);
    const naturalPlayerHeight = bounds.bottom - bounds.top;
    const scale = Math.min(1, availableHeight / Math.max(1, naturalPlayerHeight));
    const playerHeight = naturalPlayerHeight * scale;
    const playerTop = upperBottom + (lowerTop - upperBottom - playerHeight) / 2;
    drawMatchPlayers(ctx, form.players, playerTop - bounds.top * scale, scale);
  } else {
    const ranks = displayedRanks(form.ranks);
    if (ranks.length > 0 && new Set(ranks.map((rank) => rank.key)).size === 1) {
      const infoHeight = drawSinglePlaceInfo(ctx, assets, form, rankY, 260);
      const lowerTop = form.comment.trim()
        ? drawBottomComment(ctx, assets, form, 1100)
        : 1300;
      drawSinglePlace(ctx, ranks, rankY + infoHeight + 36, lowerTop - 20);
    } else {
      drawInfo(ctx, assets, form, rankY, 1300 - rankY);
      drawRanks(ctx, ranks, form.infoWidth, rankY, 1300 - rankY);
    }
    drawPointsNotice(ctx, form.ranks, assets.themeTextColor);
  }
  ctx.drawImage(assets.footerLeft, 0, 1154, 345, 345);
}
