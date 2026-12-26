import type { Crop } from "./render";

export function photoCrop(
  imageWidth: number,
  imageHeight: number,
  crop: Crop,
  height: number,
) {
  const width = 1080;
  const scale = Math.max(width / imageWidth, height / imageHeight) * crop.zoom;
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  return {
    x: ((imageWidth - sourceWidth) * crop.x) / 100,
    y: ((imageHeight - sourceHeight) * crop.y) / 100,
    width: sourceWidth,
    height: sourceHeight,
  };
}
