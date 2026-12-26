export type Rank = {
  id: string;
  rank: number;
  customRank: string | null;
  highlighted: boolean;
  names: string;
  points: string;
  affiliation: string;
  area: string;
  showPoints: boolean;
  showAffiliation: boolean;
  showArea: boolean;
};

export type Player = {
  id: string;
  name: string;
  sets: string;
  outcome: "" | "WIN" | "Lose" | "DRAW";
  details: string;
};

export type FormData = {
  mode: "tournament" | "match";
  infoWidth: number;
  matchInfoWidth: number;
  photoHeight: number;
  logoScale: number;
  background: string;
  title: string;
  series: string;
  organizer: string;
  date: string;
  location: string;
  eventType: string;
  participants: string;
  comment: string ;
  author: string;
  ranks: Rank[];
  gameType: string;
  gameTypeOther: string;
  gameTypeSubtitle: string;
  gameTypeBestOf: string;
  victoryCondition: string;
  players: Player[];
};

export const INFO_WIDTH_MIN = 280;
export const INFO_WIDTH_MAX = 520;
export const INFO_WIDTH_DEFAULT = 400;
export const MATCH_INFO_WIDTH_DEFAULT = 520;
export const MATCH_INFO_WIDTH_MAX = 760;
export const PHOTO_HEIGHT_MIN = 500;
export const PHOTO_HEIGHT_MAX = 650;
export const PHOTO_HEIGHT_DEFAULT = 607.5;
export const DEFAULT_BACKGROUND = "filmgrain.png";

export function downloadFilename(title: string, date: Date): string {
  const safeTitle = title.trim().replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, "_");
  const timestamp = [
    String(date.getFullYear()).padStart(4, "0"),
    ...[
      date.getMonth() + 1,
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
    ].map((value) => String(value).padStart(2, "0")),
  ].join("");
  return `tulos_${safeTitle}_${timestamp}.png`;
}

export function newRank(rank: number): Rank {
  return {
    id: Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
      value.toString(16).padStart(8, "0"),
    ).join(""),
    rank,
    customRank: null,
    highlighted: false,
    names: "",
    points: "",
    affiliation: "",
    area: "",
    showPoints: false,
    showAffiliation: false,
    showArea: false,
  };
}

export function newPlayer(): Player {
  return {
    id: Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
      value.toString(16).padStart(8, "0"),
    ).join(""),
    name: "",
    sets: "",
    outcome: "",
    details: "",
  };
}

function defaultPlayers(): Player[] {
  return [1, 2].map((number) => ({
    ...newPlayer(),
    name: `選手名${number}`,
    sets: "1",
    outcome: "WIN",
  }));
}

export function initialForm(): FormData {
  return {
    mode: "tournament",
    infoWidth: INFO_WIDTH_DEFAULT,
    matchInfoWidth: MATCH_INFO_WIDTH_DEFAULT,
    photoHeight: PHOTO_HEIGHT_DEFAULT,
    logoScale: 100,
    background: DEFAULT_BACKGROUND,
    title: "モルック大会",
    series: "",
    organizer: "",
    date: "",
    location: "",
    eventType: "",
    participants: "",
    comment: "",
    author: "",
    ranks: [1, 2, 3, 4].map((rank) => ({
      ...newRank(rank),
      names: `${ordinal(rank)} Player`,
      highlighted: rank === 1,
    })),
    gameType: "決勝",
    gameTypeOther: "試合",
    gameTypeSubtitle: "MATCH",
    gameTypeBestOf: "",
    victoryCondition: "",
    players: defaultPlayers(),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type SavedRank = Omit<Rank, "customRank" | "highlighted"> & {
  customRank?: string | null;
  highlighted?: boolean;
};

type SavedForm = Omit<
  FormData,
  | "ranks"
  | "infoWidth"
  | "matchInfoWidth"
  | "photoHeight"
  | "logoScale"
  | "background"
  | "mode"
  | "gameType"
  | "gameTypeOther"
  | "gameTypeSubtitle"
  | "gameTypeBestOf"
  | "victoryCondition"
  | "players"
> & {
  ranks: SavedRank[];
  infoWidth?: number;
  matchInfoWidth?: number;
  photoHeight?: number;
  logoScale?: number;
  background?: string;
  mode?: "tournament" | "match";
  gameType?: string;
  gameTypeOther?: string;
  gameTypeSubtitle?: string;
  gameTypeBestOf?: string;
  victoryCondition?: string;
  players?: Player[];
};

function isSavedForm(value: unknown): value is SavedForm {
  if (!isRecord(value)) return false;
  const fields = [
    "title",
    "series",
    "organizer",
    "date",
    "location",
    "eventType",
    "participants",
    "comment",
    "author",
  ];
  return (
    fields.every((field) => typeof value[field] === "string") &&
    (value.infoWidth === undefined ||
      (typeof value.infoWidth === "number" &&
        Number.isInteger(value.infoWidth) &&
        value.infoWidth >= INFO_WIDTH_MIN &&
        value.infoWidth <= INFO_WIDTH_MAX)) &&
    (value.matchInfoWidth === undefined ||
      (typeof value.matchInfoWidth === "number" &&
        Number.isInteger(value.matchInfoWidth) &&
        value.matchInfoWidth >= INFO_WIDTH_MIN &&
        value.matchInfoWidth <= MATCH_INFO_WIDTH_MAX)) &&
    (value.photoHeight === undefined ||
      (typeof value.photoHeight === "number" &&
        Number.isFinite(value.photoHeight) &&
        value.photoHeight >= PHOTO_HEIGHT_MIN &&
        value.photoHeight <= PHOTO_HEIGHT_MAX)) &&
    (value.logoScale === undefined ||
      (typeof value.logoScale === "number" &&
        Number.isInteger(value.logoScale) &&
        value.logoScale >= 50 &&
        value.logoScale <= 200)) &&
    (value.background === undefined ||
      (typeof value.background === "string" && value.background.length > 0)) &&
    (value.mode === undefined ||
      value.mode === "tournament" ||
      value.mode === "match") &&
    (value.gameType === undefined || typeof value.gameType === "string") &&
    (value.gameTypeOther === undefined ||
      typeof value.gameTypeOther === "string") &&
    (value.gameTypeSubtitle === undefined ||
      typeof value.gameTypeSubtitle === "string") &&
    (value.gameTypeBestOf === undefined ||
      typeof value.gameTypeBestOf === "string") &&
    (value.victoryCondition === undefined ||
      typeof value.victoryCondition === "string") &&
    (value.players === undefined ||
      (Array.isArray(value.players) &&
        value.players.length > 0 &&
        value.players.every(
          (player: unknown) =>
            isRecord(player) &&
            ["id", "name", "sets", "details"].every(
              (field) => typeof player[field] === "string",
            ) &&
            (player.outcome === "" ||
              player.outcome === "WIN" ||
              player.outcome === "Lose" ||
              player.outcome === "DRAW"),
        ))) &&
    Array.isArray(value.ranks) &&
    value.ranks.every(
      (rank: unknown) =>
        isRecord(rank) &&
        ["id", "names", "points", "affiliation", "area"].every(
          (field) => typeof rank[field] === "string",
        ) &&
        typeof rank.rank === "number" &&
        Number.isInteger(rank.rank) &&
        rank.rank >= 1 &&
        rank.rank <= 16 &&
        (rank.customRank === undefined ||
          rank.customRank === null ||
          typeof rank.customRank === "string") &&
        (rank.highlighted === undefined ||
          typeof rank.highlighted === "boolean") &&
        ["showPoints", "showAffiliation", "showArea"].every(
          (field) => typeof rank[field] === "boolean",
        ),
    )
  );
}

export function parseFormData(value: unknown): FormData | null {
  if (!isSavedForm(value)) return null;
  return {
    ...value,
    mode: value.mode ?? "tournament",
    infoWidth: value.infoWidth ?? INFO_WIDTH_DEFAULT,
    matchInfoWidth: value.matchInfoWidth ?? MATCH_INFO_WIDTH_DEFAULT,
    photoHeight: value.photoHeight ?? PHOTO_HEIGHT_DEFAULT,
    logoScale: value.logoScale ?? 100,
    background: value.background ?? DEFAULT_BACKGROUND,
    gameType: value.gameType ?? "決勝",
    gameTypeOther: value.gameTypeOther ?? "試合",
    gameTypeSubtitle: value.gameTypeSubtitle ?? "MATCH",
    gameTypeBestOf: value.gameTypeBestOf ?? "",
    victoryCondition: value.victoryCondition ?? "",
    players: value.players ?? defaultPlayers(),
    ranks: value.ranks.map((rank) => ({
      ...rank,
      customRank: rank.customRank ?? null,
      highlighted: rank.highlighted ?? rank.rank === 1,
    })),
  };
}

export function rankNumber(rank: Rank): number | null {
  if (rank.customRank === null) return rank.rank;
  if (!/^\d+$/.test(rank.customRank)) return null;
  const value = Number(rank.customRank);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function ordinal(rank: number): string {
  const suffixes = ["th", "st", "nd", "rd"];
  const suffix =
    rank % 100 >= 11 && rank % 100 <= 13 ? "th" : (suffixes[rank % 10] ?? "th");
  return `${rank}${suffix}`;
}
