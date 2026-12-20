import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import {
  INFO_WIDTH_MAX,
  INFO_WIDTH_MIN,
  MATCH_INFO_WIDTH_DEFAULT,
  MATCH_INFO_WIDTH_MAX,
  initialForm,
  newRank,
} from "../src/model.ts";

let server;
let renderImage;
let backgroundNames;
let loadBackground;
let loadAssets;

before(async () => {
  server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true },
    appType: "custom",
  });
  ({ renderImage, backgroundNames, loadBackground, loadAssets } =
    await server.ssrLoadModule("/src/render.ts"));
});

after(async () => {
  await server?.close();
});

function render(
  form,
  background,
  drawnImages = [],
  imageCalls = [],
  themeTextColor = "#edc2a8",
  logo = null,
) {
  const calls = [];
  let transform = { x: 0, y: 0, sx: 1, sy: 1 };
  const stack = [];
  const ctx = {
    font: "",
    fillStyle: "",
    textAlign: "left",
    textBaseline: "top",
    measureText(text) {
      const size = Number(this.font.match(/([\d.]+)px/)?.[1] ?? 0);
      return {
        width: Array.from(text).length * size * 0.6,
        actualBoundingBoxAscent: size * 0.7,
        actualBoundingBoxDescent: size * 0.15,
      };
    },
    fillText(text, x, y, maxWidth) {
      calls.push({
        text,
        x,
        y,
        maxWidth,
        absoluteX: transform.x + x * transform.sx,
        absoluteY: transform.y + y * transform.sy,
        font: this.font,
        color: this.fillStyle,
        textAlign: this.textAlign,
        baseline: this.textBaseline,
      });
    },
    clearRect() { },
    drawImage(image, ...args) {
      drawnImages.push(image);
      imageCalls.push({ image, args, shadowColor: this.shadowColor, shadowBlur: this.shadowBlur });
    },
    save() {
      stack.push({ ...transform });
    },
    restore() {
      transform = stack.pop();
    },
    translate(x, y) {
      transform.x += x * transform.sx;
      transform.y += y * transform.sy;
    },
    scale(x, y) {
      transform.sx *= x;
      transform.sy *= y;
    },
  };
  const canvas = { width: 1080, height: 1350, getContext: () => ctx };
  const photo = { name: "photo", naturalWidth: 1600, naturalHeight: 900 };
  const assets = {
    ...Object.fromEntries(
      [
      "defaultPhoto",
      "noImage",
      "stick",
      "upperLeft",
      "bottomRight",
      "headerLeft",
      "headerRight",
      "tournamentInfo",
      "matchInfo",
      "footerLeft",
      "quoteStart",
      "quoteEnd",
      ].map((name) => [name, name === "defaultPhoto" ? photo : { name }]),
    ),
    themeTextColor,
  };
  renderImage(canvas, assets, background ?? { name: "background" }, form, null, {
    x: 50,
    y: 50,
    zoom: 1,
  }, logo);
  return calls;
}

test("PNG backgrounds are selectable and the chosen image is drawn", async () => {
  assert.ok(backgroundNames.includes("filmgrain.png"));
  assert.ok(backgroundNames.includes("sunset.png"));
  assert.ok(backgroundNames.includes("aurora.png"));
  assert.ok(backgroundNames.includes("blueblack.png"));
  assert.ok(backgroundNames.includes("dark.png"));
  assert.ok(backgroundNames.includes("rainy.png"));
  assert.ok(backgroundNames.includes("christmas.png"));
  assert.ok(backgroundNames.includes("forest.png"));
  await assert.rejects(loadBackground("missing.png"), /見つかりません/);
  const selected = { name: "selected background" };
  const drawnImages = [];
  render(initialForm(), selected, drawnImages);
  assert.equal(drawnImages[0], selected);
});

test("theme-specific parts follow the selected background while common parts stay shared", async () => {
  const originalImage = globalThis.Image;
  globalThis.Image = class {
    set src(value) {
      this.source = value;
      this.onload();
    }
  };
  try {
    const blueBackgrounds = ["dark.png", "aurora.png", "blueblack.png", "forest.png"];
    const blueAssets = await Promise.all(blueBackgrounds.map(loadAssets));
    const orangeAssets = await Promise.all(
      backgroundNames
        .filter((name) => !blueBackgrounds.includes(name))
        .map(loadAssets),
    );
    for (const assets of blueAssets) {
      assert.equal(assets.themeTextColor, "#aac5eb");
      assert.match(assets.defaultPhoto.source, /main_defalut_blue\.png$/);
      assert.match(assets.noImage.source, /noimage_blue\.svg$/);
      assert.ok(decodeURIComponent(assets.upperLeft.source).includes("#1542e2"));
      assert.ok(
        decodeURIComponent(assets.bottomRight.source).includes("#00b6ef"),
      );
      assert.match(assets.headerLeft.source, /header_left_blue\.svg$/);
      assert.match(assets.tournamentInfo.source, /tournament_info_blue\.svg$/);
      assert.match(assets.matchInfo.source, /match_info_blue\.svg$/);
      assert.match(assets.footerLeft.source, /footer_left_blue\.svg$/);
    }
    for (const assets of orangeAssets) {
      assert.equal(assets.themeTextColor, "#edc2a8");
      assert.match(assets.defaultPhoto.source, /main_default_orange\.png$/);
      assert.match(assets.noImage.source, /noimage_orange\.svg$/);
      assert.match(
        decodeURIComponent(assets.upperLeft.source),
        /#e26215/,
      );
      assert.match(
        decodeURIComponent(assets.bottomRight.source),
        /#ef0053/,
      );
      assert.match(assets.headerLeft.source, /header_left_orange\.svg$/);
      assert.match(
        assets.tournamentInfo.source,
        /tournament_info_orange\.svg$/,
      );
      assert.match(assets.matchInfo.source, /match_info_orange\.svg$/);
      assert.match(assets.footerLeft.source, /footer_left_orange\.svg$/);
    }
    assert.equal(
      blueAssets[0].headerRight.source,
      orangeAssets[0].headerRight.source,
    );
    assert.equal(blueAssets[0].stick.source, orangeAssets[0].stick.source);
  } finally {
    if (originalImage === undefined) delete globalThis.Image;
    else globalThis.Image = originalImage;
  }
});

test("NO IMAGE and the points notice use the selected theme color", () => {
  const form = initialForm();
  form.ranks[0] = { ...form.ranks[0], names: "選手", points: "42", showPoints: true };
  for (const color of ["#aac5eb", "#edc2a8"]) {
    const calls = render(form, undefined, [], [], color);
    assert.equal(
      calls.find((call) => call.text === "NO IMAGE").color,
      color,
    );
    const noticeCalls = calls.filter((call) =>
      call.text.includes("表示ポイントは、"),
    );
    assert.ok(noticeCalls.length > 0);
    assert.ok(noticeCalls.every((call) => call.color === color));
  }
});

test("NO IMAGE icon and label stay centered as the photo height changes", () => {
  const form = initialForm();
  const positions = [607.5, 650].map((photoHeight) => {
    form.photoHeight = photoHeight;
    const imageCalls = [];
    const calls = render(form, undefined, [], imageCalls);
    return {
      iconY: imageCalls.find((call) => call.image.name === "noImage").args[1],
      labelY: calls.find((call) => call.text === "NO IMAGE").absoluteY,
    };
  });

  assert.equal(positions[1].iconY - positions[0].iconY, 21.25);
  assert.equal(positions[1].labelY - positions[0].labelY, 21.25);
});

test("header SVGs are drawn below the photo and the tournament label leaves a gap at the photo edge", () => {
  const form = initialForm();
  const imageCalls = [];
  render(form, undefined, [], imageCalls);
  const drawFor = (name) =>
    imageCalls.find((call) => call.image.name === name)?.args;
  assert.deepEqual(drawFor("headerLeft"), [0, 46, 100, 16, 0, -10, 422, 81]);
  assert.deepEqual(drawFor("headerRight"), [0, 46, 100, 12, 650, -5, 430, 95]);
  assert.deepEqual(drawFor("tournamentInfo"), [
    0,
    50 + form.photoHeight - 18 - (40.9375 / 75) * 398,
    398,
    398,
  ]);
  assert.deepEqual(drawFor("footerLeft"), [0, 1154, 345, 345]);
  const photoIndex = imageCalls.findIndex(
    (call) => call.image.name === "photo",
  );
  const tournamentInfoIndex = imageCalls.findIndex(
    (call) => call.image.name === "tournamentInfo",
  );
  assert.ok(
    imageCalls.findIndex((call) => call.image.name === "headerLeft") <
    photoIndex,
  );
  assert.ok(
    imageCalls.findIndex((call) => call.image.name === "headerRight") <
    photoIndex,
  );
  assert.ok(photoIndex < tournamentInfoIndex);
});

test("match mode uses the match label and places two players around their set counts", () => {
  const form = initialForm();
  form.mode = "match";
  form.players[0] = {
    ...form.players[0],
    name: "選手A",
    sets: "3",
    outcome: "WIN",
    details: "東京",
  };
  form.players[1] = {
    ...form.players[1],
    name: "選手B",
    sets: "2",
    outcome: "Lose",
  };
  form.gameType = "準決勝";
  form.comment = "試合コメント";
  const imageCalls = [];
  const calls = render(form, undefined, [], imageCalls);
  const imageNames = imageCalls.map((call) => call.image.name);
  assert.ok(imageNames.includes("matchInfo"));
  assert.ok(!imageNames.includes("tournamentInfo"));
  const xOf = (text) => calls.find((call) => call.text === text)?.x;
  assert.ok(xOf("選手A") < xOf("3"));
  assert.ok(xOf("3") < xOf("2"));
  assert.ok(xOf("2") < xOf("選手B"));
  assert.ok(calls.some((call) => call.text === "準決勝"));
  assert.ok(calls.some((call) => call.text === "試合コメント"));
  assert.equal(calls.find((call) => call.text === "試合コメント").maxWidth, 1014);
  assert.ok(calls.find((call) => call.text === "試合コメント").absoluteY > calls.find((call) => call.text === "選手B").absoluteY);
  assert.ok(!calls.some((call) => call.text === "1st"));
});

test("three or more match players render as vertically ordered rows", () => {
  const form = initialForm();
  form.mode = "match";
  form.players = ["選手A", "選手B", "選手C"].map((name, index) => ({
    id: `player-${index}`,
    name,
    sets: String(index + 1),
    outcome: "",
    details: "",
  }));
  const calls = render(form);
  const rows = form.players.map((player) =>
    calls.find((call) => call.text === player.name),
  );
  assert.ok(rows.every(Boolean));
  assert.ok(rows[0].absoluteY < rows[1].absoluteY);
  assert.ok(rows[1].absoluteY < rows[2].absoluteY);
});

test("match players are vertically centered between game info and comment", () => {
  for (const count of [1, 2, 3, 10]) {
    for (const comment of ["コメント", "長いコメントです。".repeat(130)]) {
      const form = initialForm();
      form.mode = "match";
      form.comment = comment;
      form.players = Array.from({ length: count }, (_, index) => ({
        id: `player-${index}`,
        name: `選手${index}`,
        sets: String(index),
        outcome: "",
        details: "",
      }));
      const imageCalls = [];
      const calls = render(form, undefined, [], imageCalls);
      const first = calls.find((call) => call.text === "選手0");
      const firstOffset = count === 2 ? 8 + 53 + 64 * 0.275 : 2 + 25 + 38 * 0.275;
      const infoBottom = 670 + 124;
      const quoteTop = imageCalls.find((call) => call.image.name === "quoteStart").args[1];
      const naturalHeight = count === 2 ? 122 : (count - 1) * 76 + 48;
      const scale = Math.min(1, (quoteTop - infoBottom - 32) / naturalHeight);
      const playerTop = first.absoluteY - firstOffset * scale;
      const playerHeight = naturalHeight * scale;
      assert.ok(Math.abs((playerTop - infoBottom) - (quoteTop - playerTop - playerHeight)) < 1e-8);
    }
  }
});

test("without a comment, match players are centered above the footer", () => {
  const form = initialForm();
  form.mode = "match";
  form.players.forEach((player) => {
    player.sets = "";
    player.outcome = "";
  });
  form.players[0].name = "選手0";
  const calls = render(form);
  const playerTop =
    calls.find((call) => call.text === "選手0").absoluteY - (32 + 64 * 0.275);
  assert.ok(Math.abs((playerTop - (670 + 124)) - (1325 - playerTop - 64)) < 1e-8);
});

test("match player list stays centered and expands for longer names", () => {
  const form = initialForm();
  form.mode = "match";
  form.players = ["選手A", "選手B", "選手C"].map((name, index) => ({
    id: `player-${index}`,
    name,
    sets: String(index + 1),
    outcome: "DRAW",
    details: "",
  }));
  const short = render(form);
  const shortName = short.find((call) => call.text === "選手A");
  const shortScore = short.find((call) => call.text === "1");
  assert.ok(shortName.absoluteX > 300);
  assert.ok(shortScore.absoluteX > 540 && shortScore.absoluteX < 700);
  assert.equal(shortScore.absoluteX - shortScore.maxWidth / 2 - (shortName.absoluteX + shortName.maxWidth), 24);
  assert.equal(short.find((call) => call.text === "DRAW").absoluteX, shortScore.absoluteX);

  form.players[0].details = "所属情報".repeat(50);
  const withDetails = render(form);
  assert.equal(withDetails.find((call) => call.text === "選手A").font, shortName.font);
  assert.equal(withDetails.find((call) => call.text === "1").absoluteX, shortScore.absoluteX);

  form.players[0].name = "とても長い選手名".repeat(5);
  const long = render(form);
  assert.ok(long.find((call) => call.text === "1").absoluteX > shortScore.absoluteX);
  assert.ok(long.find((call) => call.text === form.players[0].name).absoluteX >= 27);
});

test("two-player scores stay centered and names align when only one player has details", () => {
  const form = initialForm();
  form.mode = "match";
  form.players[0].name = "A";
  form.players[0].details = "";
  form.players[0].sets = "1";
  form.players[1].name = "とても長い選手名";
  form.players[1].details = "所属情報";
  form.players[1].sets = "12";

  const calls = render(form);
  const leftName = calls.find((call) => call.text === "A");
  const rightName = calls.find((call) => call.text === "とても長い選手名");
  const leftScore = calls.find((call) => call.text === "1");
  const rightScore = calls.find((call) => call.text === "12");
  const details = calls.find((call) => call.text === "所属情報");

  const textCenter = (call) =>
    call.absoluteY - fontSize(call) * 0.275;
  assert.equal(textCenter(leftName), textCenter(rightName));
  assert.equal(textCenter(leftName), textCenter(leftScore));
  assert.equal(textCenter(rightName), textCenter(rightScore));
  const leftSpaceEdge = leftScore.absoluteX + leftScore.maxWidth / 2;
  const rightSpaceEdge = rightScore.absoluteX - rightScore.maxWidth / 2;
  assert.equal(rightSpaceEdge - leftSpaceEdge, 78);
  assert.equal((leftSpaceEdge + rightSpaceEdge) / 2, 540);
  assert.equal(leftScore.textAlign, "center");
  assert.equal(rightScore.textAlign, "center");
  assert.equal(leftName.textAlign, "right");
  assert.equal(rightName.textAlign, "left");
  assert.ok(details.absoluteY > rightName.absoluteY);
});

test("match game type supports custom labels and best X", () => {
  const form = initialForm();
  form.mode = "match";
  form.gameType = "その他";
  form.gameTypeOther = "順位決定戦";
  form.gameTypeSubtitle = "PLACEMENT";
  assert.ok(render(form).some((call) => call.text === "順位決定戦"));
  assert.ok(render(form).some((call) => call.text === "PLACEMENT"));
  form.gameType = "ベストX";
  form.gameTypeBestOf = "8";
  assert.ok(render(form).some((call) => call.text === "ベスト8"));
});

test("match game title and subtitle are vertically centered with tournament information", () => {
  const form = initialForm();
  form.mode = "match";
  form.eventType = "個人戦";
  const calls = render(form);
  const lastInfo = calls.find((call) => call.text === "個人戦");
  const title = calls.find((call) => call.text === "決勝");
  const infoCenter =
    (670 + lastInfo.absoluteY + 23 * 1.3 + 6) / 2;
  const gameCenter = title.absoluteY + (88 + 20) / 2;

  assert.ok(Math.abs(gameCenter - infoCenter) < 1e-8);
});

test("custom game labels can be cleared and victory conditions accompany the subtitle", () => {
  const form = initialForm();
  form.mode = "match";
  form.gameType = "その他";
  form.gameTypeOther = "";
  form.gameTypeSubtitle = "";
  form.victoryCondition = "3セット先取";
  let calls = render(form);
  assert.ok(!calls.some((call) => call.text === "試合" || call.text === "MATCH"));
  assert.ok(calls.some((call) => call.text === "3セット先取"));
  form.gameType = "決勝";
  calls = render(form);
  assert.match(calls.find((call) => call.text === "FINAL | 3セット先取").font, /400 .*"Noto Sans JP"/);
  form.gameType = "練習試合";
  form.victoryCondition = "";
  calls = render(form);
  assert.ok(calls.some((call) => call.text === "練習試合"));
  assert.ok(calls.some((call) => call.text === "PRACTICE MATCH"));
});

test("game subtitles wrap to at most two compact lines before shrinking", () => {
  const form = initialForm();
  form.mode = "match";
  form.gameType = "その他";
  form.gameTypeSubtitle = "あ".repeat(30);
  form.matchInfoWidth = MATCH_INFO_WIDTH_MAX;
  const subtitleLines = () => render(form).filter((call) => call.text.includes("あ"));
  let lines = subtitleLines();
  assert.equal(lines.length, 2);
  assert.equal(lines.map((line) => line.text).join(""), form.gameTypeSubtitle);
  assert.equal(fontSize(lines[0]), 20);
  assert.ok(lines.every((line) => line.font.includes('"Noto Sans JP"')));
  assert.equal(lines[1].y - lines[0].y, 24);
  form.gameTypeSubtitle = "あ".repeat(100);
  lines = subtitleLines();
  assert.equal(lines.length, 2);
  assert.equal(lines.map((line) => line.text).join(""), form.gameTypeSubtitle);
  assert.ok(fontSize(lines[0]) < 20);
  assert.ok(lines.every((line) => line.font.includes('"Noto Sans JP"')));
  assert.ok(lines.every((line) => line.text.length * fontSize(line) * 0.6 <= line.maxWidth + 1e-6));
});

test("two-player names align with their scores, including when details are present", () => {
  const form = initialForm();
  form.mode = "match";
  form.players[0].sets = "3";
  form.players[1].sets = "2";
  let calls = render(form);
  const center = (call) => call.absoluteY - fontSize(call) * 0.275;
  assert.equal(center(calls.find((call) => call.text === "選手名1")), center(calls.find((call) => call.text === "3")));
  const leftScore = calls.find((call) => call.text === "3");
  const rightScore = calls.find((call) => call.text === "2");
  const leftSpaceEdge = leftScore.absoluteX + leftScore.maxWidth / 2;
  const rightSpaceEdge = rightScore.absoluteX - rightScore.maxWidth / 2;
  assert.equal(rightSpaceEdge - leftSpaceEdge, 78);
  assert.equal((leftSpaceEdge + rightSpaceEdge) / 2, 540);
  assert.equal(leftScore.textAlign, "center");
  assert.equal(rightScore.textAlign, "center");
  assert.equal(fontSize(calls.find((call) => call.text === "選手名1")), 64);
  form.players[0].details = "所属";
  calls = render(form);
  const name = calls.find((call) => call.text === "選手名1");
  const details = calls.find((call) => call.text === "所属");
  const score = calls.find((call) => call.text === "3");
  assert.equal(center(name), center(score));
  assert.ok(center(details) > center(name));
});

test("uploaded logos replace the stick and retain their aspect ratio with a shadow in both modes", () => {
  for (const mode of ["tournament", "match"]) {
    const form = initialForm();
    form.mode = mode;
    const logo = { name: "logo", naturalWidth: 400, naturalHeight: 200 };
    const images = [];
    render(form, undefined, [], images, undefined, logo);
    assert.ok(!images.some((call) => call.image.name === "stick"));
    const call = images.find((entry) => entry.image === logo);
    assert.deepEqual(call.args, [895, 70, 160, 80]);
    assert.equal(call.shadowColor, "rgba(0, 0, 0, 0.35)");
    assert.equal(call.shadowBlur, 12);
  }
});

test("logo scaling keeps its top right corner fixed at each size limit", () => {
  const form = initialForm();
  const logo = { name: "logo", naturalWidth: 200, naturalHeight: 400 };
  for (const [scale, width, height] of [[50, 40, 80], [100, 80, 160], [200, 160, 320]]) {
    form.logoScale = scale;
    const images = [];
    render(form, undefined, [], images, undefined, logo);
    const call = images.find((entry) => entry.image === logo);
    assert.deepEqual(call.args, [1055 - width, 70, width, height]);
  }
});

test("match info and game title use adjacent adjustable widths", () => {
  const form = initialForm();
  form.mode = "match";
  for (const width of [INFO_WIDTH_MIN, MATCH_INFO_WIDTH_DEFAULT, MATCH_INFO_WIDTH_MAX]) {
    form.matchInfoWidth = width;
    const calls = render(form);
    const info = calls.find((call) => call.text === "モルック大会");
    const game = calls.find((call) => call.text === "決勝");
    assert.equal(info.absoluteX + info.maxWidth, game.absoluteX);
    assert.equal(game.x + game.maxWidth, 1053);
  }
});

test("match info retains its natural font size when event type is displayed", () => {
  const form = initialForm();
  Object.assign(form, {
    mode: "match",
    title: "大会タイトル",
    series: "#大会",
    organizer: "主催者",
    date: "2026-12-16",
    location: "会場",
    eventType: "",
    participants: "32",
  });
  const withoutType = render(form);
  form.eventType = "個人戦";
  const withType = render(form);
  for (const text of ["大会タイトル", "#大会", "主催者", "2026.12.16 会場"]) {
    const before = withoutType.find((call) => call.text === text);
    const after = withType.find((call) => call.text === text);
    assert.equal(before.font, after.font);
    assert.equal(before.absoluteY, after.absoluteY);
  }
  assert.equal(fontSize(withType.find((call) => call.text === "個人戦・32名参加")), 23);
});

test("match player labels use independent widths and scores show outcomes below in Chakra Petch", () => {
  const form = initialForm();
  form.mode = "match";
  form.players[0] = { ...form.players[0], name: "選手A", sets: "3", outcome: "WIN" };
  form.players[1] = { ...form.players[1], name: "選手B", sets: "2", outcome: "DRAW" };
  const before = render(form);
  form.players[0].details = "所属の詳細".repeat(30);
  const after = render(form);
  const find = (calls, text) => calls.find((call) => call.text === text);
  assert.equal(find(before, "選手A").font, find(after, "選手A").font);
  assert.equal(find(before, "選手A").x, find(after, "選手A").x);
  for (const [score, outcome] of [["3", "WIN"], ["2", "DRAW"]]) {
    const number = find(after, score);
    const result = find(after, outcome);
    assert.match(number.font, /700 .*"Chakra Petch"/);
    assert.match(result.font, /700 .*"Chakra Petch"/);
    assert.equal(number.x, result.x);
    assert.equal(number.textAlign, "center");
    assert.equal(result.textAlign, "center");
    assert.ok(result.absoluteY > number.absoluteY);
  }
  const leftName = find(after, "選手A");
  const rightName = find(after, "選手B");
  const leftScore = find(after, "3");
  const rightScore = find(after, "2");
  assert.ok(Math.abs(leftScore.x - leftScore.maxWidth / 2 - leftName.x - 32) < 1e-8);
  assert.ok(Math.abs(rightName.x - rightScore.x - rightScore.maxWidth / 2 - 32) < 1e-8);
});

test("match long comments reflow across full width instead of shrinking horizontally", () => {
  const form = initialForm();
  form.mode = "match";
  form.comment = "長いコメントです。".repeat(130);
  form.author = "記録者";
  const calls = render(form);
  const commentLines = calls.filter((call) => call.font.includes('"Noto Serif JP"'));
  assert.ok(commentLines.length > 1);
  assert.ok(commentLines.every((call) => call.absoluteX === 39 && call.maxWidth === 1014));
  assert.ok(commentLines.at(-1).absoluteY < 1325);
  assert.ok(calls.find((call) => call.text === "── 記録者").absoluteY < 1325);
});

test("match comment stays below a long player list with maximum photo height", () => {
  const form = initialForm();
  form.mode = "match";
  form.photoHeight = 650;
  form.comment = "コメント";
  form.players = Array.from({ length: 10 }, (_, index) => ({
    id: `player-${index}`,
    name: `Player${index}`,
    sets: String(index),
    outcome: "",
    details: "",
  }));
  const calls = render(form);
  const lastPlayer = calls.find((call) => call.text === "Player9");
  const comment = calls.find((call) => call.text === "コメント");
  assert.ok(comment.absoluteY > lastPlayer.absoluteY);
  assert.ok(comment.absoluteY < 1300);
});

test("comment positions remain fixed at the bottom as photo height changes in both modes", () => {
  for (const mode of ["tournament", "match"]) {
    for (const comment of ["コメント", "長いコメントです。".repeat(12)]) {
      for (const author of ["", "記録者"]) {
        const form = initialForm();
        form.mode = mode;
        form.comment = comment;
        form.author = author;
        const positions = [500, 607.5, 650].map((height) => {
          form.photoHeight = height;
          const calls = render(form);
          const lines = calls.filter((call) => call.font.includes('"Noto Serif JP"'));
          const byline = calls.find((call) => call.text === "── 記録者");
          const last = byline ?? lines.at(-1);
          const bottom = last.absoluteY + (byline ? (mode === "match" ? 27 : 18 * 1.3 + 6) : 29 * 1.3 + 8);
          assert.ok(Math.abs(bottom - 1300) < 1e-8);
          return [...lines.map((line) => line.absoluteY), ...(byline ? [byline.absoluteY] : [])];
        });
        assert.deepEqual(positions[0], positions[1], mode);
        assert.deepEqual(positions[1], positions[2], mode);
        assert.ok(positions[0].at(-1) < 1325);
      }
    }
  }
});

test("photo height adjusts its crop and moves the lower sections together", () => {
  const form = initialForm();
  form.eventType = "個人戦";
  form.ranks[0] = { ...form.ranks[0], names: "優勝者" };
  const defaultImageCalls = [];
  const defaultCalls = render(form, undefined, [], defaultImageCalls);

  form.photoHeight = 650;
  const tallerImageCalls = [];
  const tallerCalls = render(form, undefined, [], tallerImageCalls);
  const imageDraw = (calls, name) =>
    calls.find((call) => call.image.name === name)?.args;
  const defaultPhotoDraw = imageDraw(defaultImageCalls, "photo");
  const tallerPhotoDraw = imageDraw(tallerImageCalls, "photo");
  assert.deepEqual(defaultPhotoDraw.slice(4), [0, 50, 1080, 607.5]);
  assert.deepEqual(tallerPhotoDraw.slice(4), [0, 50, 1080, 650]);
  assert.deepEqual(imageDraw(tallerImageCalls, "tournamentInfo"), [
    0,
    50 + form.photoHeight - 18 - (40.9375 / 75) * 398,
    398,
    398,
  ]);
  assert.deepEqual(imageDraw(tallerImageCalls, "bottomRight"), [
    1002,
    623.5,
    53,
    53,
  ]);
  const defaultEvent = defaultCalls.find((call) => call.text === "個人戦");
  const tallerEvent = tallerCalls.find((call) => call.text === "個人戦");
  const defaultTitle = defaultCalls.find((call) => call.text === "モルック大会");
  const tallerTitle = tallerCalls.find((call) => call.text === "モルック大会");
  const defaultRank = defaultCalls.find((call) => call.text === "優勝者");
  const tallerRank = tallerCalls.find((call) => call.text === "優勝者");
  assert.equal(defaultTitle.absoluteY, 670);
  assert.equal(tallerTitle.absoluteY, 712.5);
  assert.equal(tallerEvent.absoluteY - defaultEvent.absoluteY, 42.5);
  assert.equal(tallerRank.absoluteY - defaultRank.absoluteY, 21.25);
});

test("points notice appears only when a rank with displayed points is rendered", () => {
  const form = initialForm();
  form.ranks[0] = { ...form.ranks[0], names: "優勝者", points: "42", showPoints: true };
  const visibleCalls = render(form);
  const visibleNotice = visibleCalls.map((call) => call.text).join("");
  assert.ok(visibleNotice.includes("表示ポイントは、"));
  assert.ok(visibleNotice.includes("開催された大会とは無関係のデータです。"));
  const noticeLines = visibleCalls.filter((call) => call.y >= 1310);
  assert.ok(noticeLines.length >= 2);
  assert.ok(
    noticeLines.every((call) => call.x === 1070 && call.maxWidth === 530),
  );
  assert.ok(noticeLines.every((call) => fontSize(call) === 15));

  for (const rank of [
    { ...form.ranks[0], showPoints: false },
    { ...form.ranks[0], names: "" },
    { ...form.ranks[0], customRank: " " },
  ]) {
    form.ranks = [rank];
    const calls = render(form);
    assert.ok(!calls.some((call) => call.text.includes("表示ポイントは、")));
  }
});

function fontSize(call) {
  return Number(call.font.match(/([\d.]+)px/)[1]);
}

test("event text preserves line breaks, splits series on spaces, and separates the comment", () => {
  const form = initialForm();
  Object.assign(form, {
    title: "大会名一行目\n大会名二行目",
    series: "#first #second　#third",
    organizer: "主催者一\n主催者二",
    date: "2026-06-01",
    location: "東京\n会場",
    eventType: "個人戦",
    comment: "楽しかった",
  });
  const calls = render(form);
  const texts = calls.map((call) => call.text);
  for (const text of [
    "大会名一行目",
    "大会名二行目",
    "#first",
    "#second",
    "#third",
    "主催者一",
    "主催者二",
    "2026.06.01 東京",
    "会場",
  ]) {
    assert.ok(texts.includes(text), text);
  }
  const event = calls.find((call) => call.text === "個人戦");
  const comment = calls.find((call) => call.text === "楽しかった");
  assert.ok(comment.y - event.y > fontSize(event) * 1.3 + 6);
});

test("wrapped title, organizer, and location lines stay compact", () => {
  const form = initialForm();
  Object.assign(form, {
    title: "大会名一行目\n大会名二行目",
    organizer: "主催者一行目\n主催者二行目",
    location: "開催地一行目\n開催地二行目",
  });
  const calls = render(form);
  const yOf = (text) => calls.find((call) => call.text === text).y;
  const assertCompact = (first, second, size) =>
    assert.ok(
      Math.abs(yOf(second) - yOf(first) - size * 1.3) < 1e-8,
    );

  assertCompact("大会名一行目", "大会名二行目", 28);
  assertCompact("主催者一行目", "主催者二行目", 23);
  assertCompact("開催地一行目", "開催地二行目", 23);
});

test("organizer and following event details have equal vertical spacing", () => {
  const form = initialForm();
  Object.assign(form, {
    organizer: "主催者",
    date: "2026-01-01",
    location: "東京都",
    participants: "30",
    eventType: "個人戦",
  });
  const calls = render(form);
  const yOf = (text) => calls.find((call) => call.text === text).y;
  const organizerToDate = yOf("2026.01.01 東京都") - yOf("主催者");
  const dateToEvent = yOf("個人戦・30名参加") - yOf("2026.01.01 東京都");

  assert.ok(Math.abs(organizerToDate - dateToEvent) < 1e-8);
});

test("comment quotes use image assets instead of text glyphs", () => {
  const form = initialForm();
  form.comment = "コメント本文";
  const imageCalls = [];
  const calls = render(form, undefined, [], imageCalls);

  assert.ok(!calls.some((call) => /[“”]/u.test(call.text)));
  const quoteStart = imageCalls.find(
    (call) => call.image.name === "quoteStart",
  );
  const quoteEnd = imageCalls.find((call) => call.image.name === "quoteEnd");
  assert.deepEqual(quoteStart.args.slice(0, 1), [0]);
  assert.deepEqual(quoteStart.args.slice(2), [36, 36]);
  assert.deepEqual(quoteEnd.args.slice(0, 1), [form.infoWidth - 12]);
  assert.deepEqual(quoteEnd.args.slice(2), [36, 36]);

  form.comment = "";
  const noCommentImageCalls = [];
  render(form, undefined, [], noCommentImageCalls);
  assert.ok(
    !noCommentImageCalls.some((call) =>
      ["quoteStart", "quoteEnd"].includes(call.image.name),
    ),
  );
});

test("comment author is right-aligned", () => {
  const form = initialForm();
  form.comment = "コメント本文";
  form.author = "画像作成者";
  const author = render(form).find(
    (call) => call.text === "── 画像作成者",
  );

  assert.equal(author.textAlign, "right");
  assert.equal(author.x, form.infoWidth);
});

test("participant count uses units according to the event type", () => {
  const form = initialForm();
  form.participants = "32";

  for (const [eventType, expected] of [
    ["個人戦", "個人戦・32名参加"],
    ["チーム戦", "チーム戦・32チーム参加"],
    ["団体戦", "団体戦・32チーム参加"],
    ["その他", "その他・32参加"],
    ["", "32参加"],
  ]) {
    form.eventType = eventType;
    const calls = render(form);
    assert.ok(calls.some((call) => call.text === expected), expected);
  }
});

test("comment wrapping keeps punctuation and brackets together while preserving text and explicit breaks", () => {
  const form = initialForm();
  form.infoWidth = INFO_WIDTH_MIN;
  for (const comment of [
    `${"あ".repeat(14)}。続き`,
    `${"あ".repeat(13)}「楽しい！」次の文`,
    `${"あ".repeat(14)}、。！？）続き`,
    `${"あ".repeat(14)}\n別の行`,
  ]) {
    form.comment = comment;
    const lines = render(form).filter((call) =>
      call.font.includes("Noto Serif JP"),
    );
    assert.ok(lines.length > 1);
    assert.equal(
      lines.map((line) => line.text).join(""),
      comment.replaceAll("\n", ""),
    );
    for (const line of lines.slice(1))
      assert.doesNotMatch(line.text.trimStart(), /^[、。！？）」”]/u);
    for (const line of lines.slice(0, -1))
      assert.doesNotMatch(line.text.trimEnd(), /[「（“]$/u);
    assert.ok(
      lines.every(
        (line) =>
          Array.from(line.text).length * fontSize(line) * 0.6 <= form.infoWidth,
      ),
    );
  }
});

test("comment wrapping does not split Latin words at line boundaries", () => {
  const form = initialForm();
  form.infoWidth = INFO_WIDTH_MIN;
  form.comment = "写真：@molkky_mania のXより";
  let lines = render(form).filter((call) =>
    call.font.includes("Noto Serif JP"),
  );
  const handleLines = lines.filter((line) =>
    line.text.includes("molkky_mania"),
  );
  assert.equal(handleLines.length, 1);
  assert.ok(handleLines[0].text.includes("@molkky_mania"));

  const longWord = "molkky_mania".repeat(4);
  form.comment = longWord;
  lines = render(form).filter((call) =>
    call.font.includes("Noto Serif JP"),
  );
  assert.equal(
    lines.filter((line) => line.text.includes(longWord)).length,
    1,
  );
});

test("unbreakable punctuation sequences remain within the comment width", () => {
  const form = initialForm();
  form.infoWidth = INFO_WIDTH_MIN;
  form.comment = `あ${"。".repeat(40)}`;
  const lines = render(form).filter((call) =>
    call.font.includes("Noto Serif JP"),
  );
  assert.ok(
    lines.some(
      (line) =>
        Array.from(line.text).length * fontSize(line) * 0.6 > form.infoWidth,
    ),
  );
  assert.ok(lines.every((line) => line.maxWidth === form.infoWidth - 12));
});

test("rank labels align with names, duplicates appear once, and details follow each highlighted entry", () => {
  const form = initialForm();
  const first = { ...form.ranks[0], names: "優勝者" };
  const second = {
    ...form.ranks[1],
    names: "二位の一人目",
    points: "42",
    showPoints: true,
    affiliation: "チーム",
    area: "東京",
    showAffiliation: true,
    showArea: true,
  };
  const tied = { ...newRank(2), names: "二位の二人目", highlighted: true };
  const ninth = { ...newRank(9), names: "九位の一人目" };
  const tiedNinth = { ...newRank(9), names: "九位の二人目" };
  form.ranks = [first, second, tied, ninth, tiedNinth];
  const calls = render(form);
  const find = (text) => calls.find((call) => call.text === text);
  assert.equal(calls.filter((call) => call.text === "2nd").length, 1);
  assert.equal(calls.filter((call) => call.text === "9th").length, 1);
  assert.equal(find("42 Pts. / チーム / 東京").color, "#fffaf3");
  assert.equal(find("二位の二人目").color, "#cffe00");
  assert.ok(fontSize(find("2nd")) < fontSize(find("1st")));
  const visualCenter = (call) =>
    call.y - (fontSize(call) * 0.7 - fontSize(call) * 0.15) / 2;
  assert.equal(visualCenter(find("1st")), visualCenter(find("優勝者")));
});

test("multiline names share a font size sized to the longest line", () => {
  const form = initialForm();
  const longName = "とても長い選手名".repeat(12);
  form.ranks = [{ ...form.ranks[0], names: `短い名前\n${longName}` }];
  const calls = render(form);
  const first = calls.find((call) => call.text === "短い名前");
  const long = calls.find((call) => call.text === longName);
  assert.ok(long);
  assert.equal(
    calls.filter((call) => call.text.includes("とても長い選手名")).length,
    1,
  );
  assert.equal(fontSize(first), fontSize(long));
  assert.ok(fontSize(long) < 70);
  assert.ok(long.y > first.y);
});

test("a single displayed place uses first-place sizing without changing its highlighting", () => {
  const form = initialForm();
  for (const [place, customRank, labelText] of [[2, null, "2nd"], [5, null, "5th"], [9, null, "9th"], [1, "17", "17th"]]) {
    form.ranks = [
      { ...newRank(place), customRank, names: "選手", highlighted: false },
      { ...newRank(3), names: "" },
    ];
    const calls = render(form);
    const name = calls.find((call) => call.text === "選手");
    const label = calls.find((call) => call.text === labelText);
    assert.equal(fontSize(name), 70);
    assert.equal(fontSize(label), 53);
    assert.equal(name.color, "#fffaf3");
  }
});

test("same-place entries are enlarged while multiple places retain their usual sizes", () => {
  const form = initialForm();
  form.ranks = [
    { ...newRank(3), names: "選手A" },
    { ...newRank(3), names: "選手B" },
  ];
  let calls = render(form);
  assert.equal(fontSize(calls.find((call) => call.text === "選手A")), 70);
  assert.equal(fontSize(calls.find((call) => call.text === "選手B")), 70);
  assert.equal(calls.filter((call) => call.text === "3rd").length, 1);
  form.ranks[1].rank = 4;
  calls = render(form);
  assert.equal(fontSize(calls.find((call) => call.text === "選手A")), 52);
});

test("custom text ranks use Japanese text, follow numeric places, and display their points", () => {
  const form = initialForm();
  form.ranks = [
    { ...newRank(1), customRank: "ベスト32", names: "選手A", showPoints: true, points: "5" },
    { ...newRank(1), customRank: "17", names: "選手B" },
    { ...newRank(2), names: "選手C" },
    { ...newRank(1), customRank: "敢闘賞", names: "選手D" },
  ];
  const calls = render(form);
  const find = (text) => calls.find((call) => call.text === text);
  assert.ok(find("選手C").absoluteY < find("選手B").absoluteY);
  assert.ok(find("選手B").absoluteY < find("選手A").absoluteY);
  assert.ok(find("選手A").absoluteY < find("選手D").absoluteY);
  assert.match(find("ベスト32").font, /"Noto Sans JP"/);
  assert.ok(find("5 Pts."));
  assert.ok(calls.some((call) => call.text.includes("表示ポイントは、")));
});

test("custom rank labels fit above names in the single-place layout", () => {
  const form = initialForm();
  form.ranks = [{ ...newRank(1), customRank: "ベスト32", names: "選手" }];
  let calls = render(form);
  let label = calls.find((call) => call.text === "ベスト32");
  let name = calls.find((call) => call.text === "選手");
  assert.equal(fontSize(name), 70);
  assert.equal(label.absoluteX, name.absoluteX);
  assert.ok(label.absoluteY < name.absoluteY);
  form.ranks[0].customRank = "長い順位の説明".repeat(12);
  calls = render(form);
  label = calls.find((call) => call.text === form.ranks[0].customRank);
  name = calls.find((call) => call.text === "選手");
  assert.ok(fontSize(label) < 53);
  assert.ok(label.text.length * fontSize(label) * 0.6 <= label.maxWidth + 1e-8);
  assert.equal(label.absoluteX, name.absoluteX);
  assert.ok(label.absoluteY < name.absoluteY);
});

test("one place uses a padded stacked layout and full-width comment, switching back for multiple places", () => {
  const form = initialForm();
  form.ranks = [{ ...newRank(3), names: "選手A", showPoints: true, points: "5" }];
  form.comment = "コメント";
  let calls = render(form);
  const find = (text) => calls.find((call) => call.text === text);
  const label = find("3rd");
  const name = find("選手A");
  const info = find(form.title);
  assert.equal(label.absoluteX, name.absoluteX);
  assert.ok(label.absoluteY > info.absoluteY + 36);
  assert.ok(label.absoluteY < name.absoluteY);
  assert.ok(name.absoluteY < find("5 Pts.").absoluteY);
  assert.ok(find("5 Pts.").absoluteY < find("コメント").absoluteY);
  assert.equal(find("コメント").maxWidth, 1014);
  const singleCommentY = find("コメント").absoluteY;
  form.mode = "match";
  assert.equal(render(form).find((call) => call.text === "コメント").absoluteY, singleCommentY);
  form.mode = "tournament";
  form.ranks.push({ ...newRank(4), names: "選手B" });
  calls = render(form);
  assert.ok(find("3rd").absoluteX < find("選手A").absoluteX);
  assert.equal(find("コメント").maxWidth, form.infoWidth - 12);
});

test("single-place rank details are vertically centered in the available area", () => {
  const form = initialForm();
  form.ranks = [{ ...newRank(1), names: "Winner" }];
  const calls = render(form);
  const label = calls.find((call) => call.text === "1st");

  const infoHeight = 28 * 1.3 + 6;
  const top = 670 + infoHeight + 36;
  const bottom = 1280;
  const totalHeight = 53 * 1.2 + 12 + 70 * 1.2 + 12;
  const expectedY =
    top +
    (bottom - top - totalHeight) / 2 +
    53 * 0.6 +
    (53 * 0.7 - 53 * 0.15) / 2;
  assert.ok(Math.abs(label.absoluteY - expectedY) < 1e-8);
});

test("single-place tournament information uses separate descriptive and event-detail columns", () => {
  const form = initialForm();
  form.ranks = [{ ...newRank(1), names: "Winner" }];
  Object.assign(form, {
    title: "Tournament",
    series: "#Hash\nSubtitle",
    organizer: "Organizer",
    date: "2026-12-31",
    location: "Tokyo",
    eventType: "チーム戦",
    participants: "4",
  });
  let calls = render(form);
  const find = (text) => calls.find((call) => call.text === text);

  assert.equal(find("Tournament").absoluteX, 27);
  assert.equal(find("#Hash").absoluteX, 27);
  assert.equal(find("Subtitle").absoluteX, 27);
  assert.equal(find("Organizer").absoluteX, 556);
  assert.equal(find("2026.12.31 Tokyo").absoluteX, 556);
  assert.equal(find("チーム戦・4チーム参加").absoluteX, 556);
  assert.ok(find("Organizer").absoluteY < find("2026.12.31 Tokyo").absoluteY);
  assert.ok(find("Winner").absoluteY > find("チーム戦・4チーム参加").absoluteY);

  form.ranks.push({ ...newRank(2), names: "Runner-up" });
  calls = render(form);
  assert.equal(find("2026.12.31 Tokyo").absoluteX, 27);
});

test("multiple ranks are vertically centered within the rank area", () => {
  const form = initialForm();
  form.ranks = [
    { ...newRank(1), names: "First" },
    { ...newRank(2), names: "Second" },
  ];
  const firstPlace = render(form).find((call) => call.text === "1st");
  const availableHeight = 1300 - 670;
  const rankHeight = (70 * 1.2 + 12) + (52 * 1.2 + 12);
  const offset = (availableHeight - rankHeight) / 2;
  const expectedY = 670 + offset + 70 * 0.6 + 53 * 0.275;

  assert.ok(Math.abs(firstPlace.absoluteY - expectedY) < 1e-8);
});

test("lower ranks match second-place size when there is room and use compact sizes when crowded", () => {
  const form = initialForm();
  let calls = render(form);
  const sizeOf = (text) => fontSize(calls.find((call) => call.text === text));
  assert.equal(sizeOf("2nd Player"), 52);
  assert.equal(sizeOf("3rd Player"), 52);
  assert.equal(sizeOf("4th Player"), 52);
  form.ranks = Array.from({ length: 8 }, (_, index) => ({
    ...newRank(index + 1),
    names: `選手${index + 1}`,
    points: "1",
    showPoints: true,
  }));
  calls = render(form);
  assert.equal(sizeOf("選手2"), 52);
  assert.equal(sizeOf("選手3"), 32);
  assert.equal(sizeOf("選手5"), 26);
});

test("dense rank lists start higher and use the expanded vertical area", () => {
  const form = initialForm();
  form.ranks = Array.from({ length: 16 }, (_, index) => ({
    ...newRank(index + 1),
    names: `選手${index + 1}`,
    points: "1",
    showPoints: true,
  }));
  const calls = render(form);
  const firstPlace = calls.find((call) => call.text === "1st");
  const lastPoints = calls
    .filter((call) => call.text === "1 Pts.")
    .at(-1);
  assert.ok(firstPlace.absoluteY < 720);
  assert.ok(lastPoints.absoluteY > 1280 && lastPoints.absoluteY < 1300);
});

test("multiple names have extra spacing and details and later ranks remain below them", () => {
  const form = initialForm();
  form.ranks = [
    { ...form.ranks[0], names: "一人目\n二人目", points: "42", showPoints: true },
    { ...form.ranks[1], names: "次の順位" },
  ];
  const calls = render(form);
  const find = (text) => calls.find((call) => call.text === text);
  const first = find("一人目");
  const second = find("二人目");
  assert.ok(second.y - first.y > fontSize(first) * 1.2);
  assert.ok(find("42 Pts.").y > second.y);
  assert.ok(find("次の順位").y > find("42 Pts.").y);
});

test("layout width reallocates space between event information and rank names", () => {
  const form = initialForm();
  form.title = "大会情報の長い名前".repeat(3);
  form.ranks = [
    { ...form.ranks[0], names: "長い選手名".repeat(8) },
    { ...form.ranks[1], names: "二位" },
  ];
  form.infoWidth = INFO_WIDTH_MIN;
  const narrow = render(form);
  form.infoWidth = INFO_WIDTH_MAX;
  const wide = render(form);
  const rankName = (calls) =>
    calls.find((call) => call.text === form.ranks[0].names);
  assert.ok(rankName(wide).absoluteX > rankName(narrow).absoluteX);
  assert.ok(fontSize(rankName(wide)) < fontSize(rankName(narrow)));
  assert.ok(wide.some((call) => call.text === form.title));
  assert.ok(!narrow.some((call) => call.text === form.title));
});
