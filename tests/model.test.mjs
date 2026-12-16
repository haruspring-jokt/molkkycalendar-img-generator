import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_BACKGROUND, INFO_WIDTH_DEFAULT, INFO_WIDTH_MAX, INFO_WIDTH_MIN, MATCH_INFO_WIDTH_DEFAULT, MATCH_INFO_WIDTH_MAX, PHOTO_HEIGHT_DEFAULT, PHOTO_HEIGHT_MAX, PHOTO_HEIGHT_MIN, downloadFilename, initialForm, ordinal, parseFormData, rankNumber } from '../src/model.ts';

test('download filenames use the tournament title and local timestamp', () => {
  const date = new Date(2026, 0, 2, 3, 4, 5);
  assert.equal(downloadFilename('モルック大会', date), 'tulos_モルック大会_20260102030405.png');
  assert.equal(downloadFilename('', date), 'tulos__20260102030405.png');
});

test('download filenames replace invalid filename characters in the tournament title', () => {
  const date = new Date(2026, 11, 31, 23, 59, 58);
  assert.equal(downloadFilename(' 大会/決勝:第1回\nA? ', date), 'tulos_大会_決勝_第1回_A__20261231235958.png');
});

test('existing saved drafts load with the previous first-place emphasis', () => {
  const saved = initialForm();
  for (const rank of saved.ranks) {
    delete rank.customRank;
    delete rank.highlighted;
  }
  const restored = parseFormData(saved);
  assert.ok(restored);
  assert.equal(restored.ranks[0].customRank, null);
  assert.equal(restored.ranks[0].highlighted, true);
  assert.equal(restored.ranks[1].highlighted, false);
});

test('new ranks are not highlighted by default and saved choices are retained', () => {
  const form = initialForm();
  assert.ok(form.ranks.every((rank) => !rank.highlighted));
  form.ranks[0].highlighted = true;
  form.ranks[1].highlighted = true;
  assert.deepEqual(parseFormData(form).ranks.map((rank) => rank.highlighted), [true, true, false]);
});

test('saved drafts retain the layout width and old drafts receive the original width', () => {
  const form = initialForm();
  delete form.infoWidth;
  assert.equal(parseFormData(form).infoWidth, INFO_WIDTH_DEFAULT);
  for (const width of [INFO_WIDTH_MIN, INFO_WIDTH_MAX]) {
    form.infoWidth = width;
    assert.equal(parseFormData(form).infoWidth, width);
  }
  for (const width of [INFO_WIDTH_MIN - 1, INFO_WIDTH_MAX + 1, NaN, 400.5]) {
    form.infoWidth = width;
    assert.equal(parseFormData(form), null);
  }
});

test('photo height is saved, bounded, and defaults for older drafts', () => {
  const form = initialForm();
  delete form.photoHeight;
  assert.equal(parseFormData(form).photoHeight, PHOTO_HEIGHT_DEFAULT);
  for (const height of [PHOTO_HEIGHT_MIN, PHOTO_HEIGHT_MAX]) {
    form.photoHeight = height;
    assert.equal(parseFormData(form).photoHeight, height);
  }
  for (const height of [PHOTO_HEIGHT_MIN - 1, PHOTO_HEIGHT_MAX + 1, NaN]) {
    form.photoHeight = height;
    assert.equal(parseFormData(form), null);
  }
});

test('match info width defaults independently and accepts a wider range', () => {
  const form = initialForm();
  delete form.matchInfoWidth;
  assert.equal(parseFormData(form).matchInfoWidth, MATCH_INFO_WIDTH_DEFAULT);
  form.matchInfoWidth = MATCH_INFO_WIDTH_MAX;
  assert.equal(parseFormData(form).matchInfoWidth, MATCH_INFO_WIDTH_MAX);
  form.matchInfoWidth = MATCH_INFO_WIDTH_MAX + 1;
  assert.equal(parseFormData(form), null);
});

test('background selection is saved and old drafts use the default', () => {
  const form = initialForm();
  delete form.background;
  assert.equal(parseFormData(form).background, DEFAULT_BACKGROUND);
  form.background = 'sunset.png';
  assert.equal(parseFormData(form).background, 'sunset.png');
  form.background = '';
  assert.equal(parseFormData(form), null);
});

test('old drafts default to tournament mode and new match fields are retained', () => {
  const form = initialForm();
  delete form.mode;
  delete form.gameType;
  delete form.gameTypeOther;
  delete form.gameTypeSubtitle;
  delete form.gameTypeBestOf;
  delete form.players;
  const restored = parseFormData(form);
  assert.equal(restored.mode, 'tournament');
  assert.equal(restored.gameType, '決勝');
  assert.equal(restored.gameTypeSubtitle, '');
  assert.equal(restored.players.length, 2);

  const matchForm = initialForm();
  matchForm.mode = 'match';
  matchForm.gameType = 'ベストX';
  matchForm.gameTypeBestOf = '8';
  matchForm.gameTypeSubtitle = 'PLACEMENT';
  matchForm.players[0].name = '選手A';
  matchForm.players[0].sets = '3';
  matchForm.players[0].outcome = 'DRAW';
  assert.deepEqual(parseFormData(matchForm), matchForm);
});

test('match drafts require at least one player and valid outcomes', () => {
  const form = initialForm();
  form.mode = 'match';
  form.players = [];
  assert.equal(parseFormData(form), null);
  form.players = [initialForm().players[0]];
  form.players[0].outcome = 'INVALID';
  assert.equal(parseFormData(form), null);
});

test('custom ranks accept positive safe integers, but not incomplete or invalid values', () => {
  const rank = initialForm().ranks[0];
  for (const value of ['', '0', '-1', '1.5', '9007199254740992']) {
    assert.equal(rankNumber({ ...rank, customRank: value }), null);
  }
  assert.equal(rankNumber({ ...rank, customRank: '17' }), 17);
  assert.equal(rankNumber({ ...rank, customRank: '021' }), 21);
  assert.equal(rankNumber({ ...rank, customRank: null }), 1);
});

test('ordinal suffixes work for ranks beyond 16', () => {
  assert.deepEqual([17, 21, 22, 23, 111].map(ordinal), ['17th', '21st', '22nd', '23rd', '111th']);
});
