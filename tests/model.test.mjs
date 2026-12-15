import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_BACKGROUND, INFO_WIDTH_DEFAULT, INFO_WIDTH_MAX, INFO_WIDTH_MIN, initialForm, ordinal, parseFormData, rankNumber } from '../src/model.ts';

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

test('background selection is saved and old drafts use the default', () => {
  const form = initialForm();
  delete form.background;
  assert.equal(parseFormData(form).background, DEFAULT_BACKGROUND);
  form.background = 'sunset.png';
  assert.equal(parseFormData(form).background, 'sunset.png');
  form.background = '';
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
