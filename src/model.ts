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

export type FormData = {
  infoWidth: number;
  photoHeight: number;
  background: string;
  title: string;
  series: string;
  organizer: string;
  date: string;
  location: string;
  eventType: string;
  participants: string;
  comment: string;
  author: string;
  ranks: Rank[];
};

export const INFO_WIDTH_MIN = 280;
export const INFO_WIDTH_MAX = 520;
export const INFO_WIDTH_DEFAULT = 400;
export const PHOTO_HEIGHT_MIN = 500;
export const PHOTO_HEIGHT_MAX = 650;
export const PHOTO_HEIGHT_DEFAULT = 607.5;
export const DEFAULT_BACKGROUND = "filmgrain.png";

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
    showPoints: true,
    showAffiliation: false,
    showArea: false,
  };
}

export function initialForm(): FormData {
  return {
    infoWidth: INFO_WIDTH_DEFAULT,
    photoHeight: PHOTO_HEIGHT_DEFAULT,
    background: DEFAULT_BACKGROUND,
    title: "モルック大会",
    series: "",
    organizer: "",
    date: "",
    location: "",
    eventType: "個人戦",
    participants: "",
    comment: "",
    author: "",
    ranks: [newRank(1), newRank(2), newRank(3)],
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
  "ranks" | "infoWidth" | "photoHeight" | "background"
> & {
  ranks: SavedRank[];
  infoWidth?: number;
  photoHeight?: number;
  background?: string;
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
    (value.photoHeight === undefined ||
      (typeof value.photoHeight === "number" &&
        Number.isFinite(value.photoHeight) &&
        value.photoHeight >= PHOTO_HEIGHT_MIN &&
        value.photoHeight <= PHOTO_HEIGHT_MAX)) &&
    (value.background === undefined ||
      (typeof value.background === "string" && value.background.length > 0)) &&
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
    infoWidth: value.infoWidth ?? INFO_WIDTH_DEFAULT,
    photoHeight: value.photoHeight ?? PHOTO_HEIGHT_DEFAULT,
    background: value.background ?? DEFAULT_BACKGROUND,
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
