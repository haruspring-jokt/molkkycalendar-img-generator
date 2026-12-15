import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';
import { INFO_WIDTH_MAX, INFO_WIDTH_MIN, initialForm, newRank } from '../src/model.ts';

let server;
let renderImage;
let backgroundNames;
let loadBackground;

before(async () => {
  server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true }, appType: 'custom' });
  ({ renderImage, backgroundNames, loadBackground } = await server.ssrLoadModule('/src/render.ts'));
});

after(async () => {
  await server?.close();
});

function render(form, background, drawnImages = []) {
  const calls = [];
  let transform = { x: 0, y: 0, sx: 1, sy: 1 };
  const stack = [];
  const ctx = {
    font: '',
    fillStyle: '',
    textAlign: 'left',
    textBaseline: 'top',
    measureText(text) {
      const size = Number(this.font.match(/([\d.]+)px/)?.[1] ?? 0);
      return { width: Array.from(text).length * size * 0.6, actualBoundingBoxAscent: size * 0.7, actualBoundingBoxDescent: size * 0.15 };
    },
    fillText(text, x, y, maxWidth) {
      calls.push({ text, x, y, maxWidth, absoluteX: transform.x + x * transform.sx, font: this.font, color: this.fillStyle, baseline: this.textBaseline });
    },
    clearRect() { }, drawImage(image) { drawnImages.push(image); },
    save() { stack.push({ ...transform }); },
    restore() { transform = stack.pop(); },
    translate(x, y) { transform.x += x * transform.sx; transform.y += y * transform.sy; },
    scale(x, y) { transform.sx *= x; transform.sy *= y; },
  };
  const canvas = { width: 1080, height: 1350, getContext: () => ctx };
  const image = { naturalWidth: 1600, naturalHeight: 900 };
  const assets = { defaultPhoto: image, noImage: image, stick: image, upperLeft: image, bottomRight: image };
  renderImage(canvas, assets, background ?? image, form, null, { x: 50, y: 50, zoom: 1 });
  return calls;
}

test('PNG backgrounds are selectable and the chosen image is drawn', async () => {
  assert.ok(backgroundNames.includes('filmgrain.png'));
  assert.ok(backgroundNames.includes('sunset.png'));
  await assert.rejects(loadBackground('missing.png'), /見つかりません/);
  const selected = { name: 'selected background' };
  const drawnImages = [];
  render(initialForm(), selected, drawnImages);
  assert.equal(drawnImages[0], selected);
});

function fontSize(call) {
  return Number(call.font.match(/([\d.]+)px/)[1]);
}

test('event text preserves line breaks, splits series on spaces, and separates the comment', () => {
  const form = initialForm();
  Object.assign(form, {
    title: '大会名一行目\n大会名二行目',
    series: '#first #second　#third',
    organizer: '主催者一\n主催者二',
    date: '2026-06-01',
    location: '東京\n会場',
    comment: '楽しかった',
  });
  const calls = render(form);
  const texts = calls.map((call) => call.text);
  for (const text of ['大会名一行目', '大会名二行目', '#first', '#second', '#third', 'by 主催者一', '主催者二', '2026.06.01 東京', '会場']) {
    assert.ok(texts.includes(text), text);
  }
  const event = calls.find((call) => call.text === '個人戦');
  const comment = calls.find((call) => call.text === '“ 楽しかった ”');
  assert.ok(comment.y - event.y > fontSize(event) * 1.3 + 6);
});

test('comment wrapping keeps punctuation and brackets together while preserving text and explicit breaks', () => {
  const form = initialForm();
  form.infoWidth = INFO_WIDTH_MIN;
  for (const comment of [
    `${'あ'.repeat(14)}。続き`,
    `${'あ'.repeat(13)}「楽しい！」次の文`,
    `${'あ'.repeat(14)}、。！？）続き`,
    `${'あ'.repeat(14)}\n別の行`,
  ]) {
    form.comment = comment;
    const lines = render(form).filter((call) => call.font.includes('Noto Serif JP'));
    assert.ok(lines.length > 1);
    assert.equal(lines.map((line) => line.text).join(''), `“ ${comment.replaceAll('\n', '')} ”`);
    for (const line of lines.slice(1)) assert.doesNotMatch(line.text.trimStart(), /^[、。！？）」”]/u);
    for (const line of lines.slice(0, -1)) assert.doesNotMatch(line.text.trimEnd(), /[「（“]$/u);
    assert.ok(lines.every((line) => Array.from(line.text).length * fontSize(line) * 0.6 <= form.infoWidth));
  }
});

test('unbreakable punctuation sequences remain within the comment width', () => {
  const form = initialForm();
  form.infoWidth = INFO_WIDTH_MIN;
  form.comment = `あ${'。'.repeat(40)}`;
  const lines = render(form).filter((call) => call.font.includes('Noto Serif JP'));
  assert.ok(lines.some((line) => Array.from(line.text).length * fontSize(line) * 0.6 > form.infoWidth));
  assert.ok(lines.every((line) => line.maxWidth === form.infoWidth));
});

test('rank labels align with names, duplicates appear once, and details follow each highlighted entry', () => {
  const form = initialForm();
  const first = { ...form.ranks[0], names: '優勝者' };
  const second = { ...form.ranks[1], names: '二位の一人目', points: '42', affiliation: 'チーム', area: '東京', showAffiliation: true, showArea: true };
  const tied = { ...newRank(2), names: '二位の二人目', highlighted: true };
  const ninth = { ...newRank(9), names: '九位の一人目' };
  const tiedNinth = { ...newRank(9), names: '九位の二人目' };
  form.ranks = [first, second, tied, ninth, tiedNinth];
  const calls = render(form);
  const find = (text) => calls.find((call) => call.text === text);
  assert.equal(calls.filter((call) => call.text === '2nd').length, 1);
  assert.equal(calls.filter((call) => call.text === '9th').length, 1);
  assert.equal(find('42 Pts. / チーム / 東京').color, '#fffaf3');
  assert.equal(find('二位の二人目').color, '#cffe00');
  assert.ok(fontSize(find('2nd')) < fontSize(find('1st')));
  const visualCenter = (call) => call.y - (fontSize(call) * 0.7 - fontSize(call) * 0.15) / 2;
  assert.equal(visualCenter(find('1st')), visualCenter(find('優勝者')));
});

test('long names remain on their input line and use a smaller font', () => {
  const form = initialForm();
  const longName = 'とても長い選手名'.repeat(12);
  form.ranks = [{ ...form.ranks[0], names: `短い名前\n${longName}` }];
  const calls = render(form);
  const first = calls.find((call) => call.text === '短い名前');
  const long = calls.find((call) => call.text === longName);
  assert.ok(long);
  assert.equal(calls.filter((call) => call.text.includes('とても長い選手名')).length, 1);
  assert.ok(fontSize(long) < fontSize(first));
  assert.ok(long.y > first.y);
});

test('multiple names have extra spacing and details and later ranks remain below them', () => {
  const form = initialForm();
  form.ranks = [
    { ...form.ranks[0], names: '一人目\n二人目', points: '42' },
    { ...form.ranks[1], names: '次の順位' },
  ];
  const calls = render(form);
  const find = (text) => calls.find((call) => call.text === text);
  const first = find('一人目');
  const second = find('二人目');
  assert.ok(second.y - first.y > fontSize(first) * 1.2);
  assert.ok(find('42 Pts.').y > second.y);
  assert.ok(find('次の順位').y > find('42 Pts.').y);
});

test('layout width reallocates space between event information and rank names', () => {
  const form = initialForm();
  form.title = '大会情報の長い名前'.repeat(3);
  form.ranks = [{ ...form.ranks[0], names: '長い選手名'.repeat(8) }];
  form.infoWidth = INFO_WIDTH_MIN;
  const narrow = render(form);
  form.infoWidth = INFO_WIDTH_MAX;
  const wide = render(form);
  const rankName = (calls) => calls.find((call) => call.text === form.ranks[0].names);
  assert.ok(rankName(wide).absoluteX > rankName(narrow).absoluteX);
  assert.ok(fontSize(rankName(wide)) < fontSize(rankName(narrow)));
  assert.ok(wide.some((call) => call.text === form.title));
  assert.ok(!narrow.some((call) => call.text === form.title));
});
