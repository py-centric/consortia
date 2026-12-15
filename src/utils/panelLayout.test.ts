import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampPanelWidths,
  DEFAULT_LEFT_PANEL_WIDTH,
  DEFAULT_RIGHT_PANEL_WIDTH,
  MAX_LEFT_PANEL_WIDTH,
  MAX_RIGHT_PANEL_WIDTH,
  MIN_CENTER_CANVAS_WIDTH,
  MIN_LEFT_PANEL_WIDTH,
  MIN_RIGHT_PANEL_WIDTH,
  parseStoredPanelWidths,
} from './panelLayout';

test('clampPanelWidths enforces min/max bounds and protects center canvas width', () => {
  const normal = clampPanelWidths(
    { leftWidth: 320, rightWidth: 400 },
    1440,
    { hasLeftPanel: true, hasRightPanel: true }
  );
  assert.equal(normal.leftWidth, 320);
  assert.equal(normal.rightWidth, 400);

  const clampedTooWide = clampPanelWidths(
    { leftWidth: MAX_LEFT_PANEL_WIDTH, rightWidth: MAX_RIGHT_PANEL_WIDTH },
    1120,
    { hasLeftPanel: true, hasRightPanel: true, priority: 'left' }
  );
  assert.ok(clampedTooWide.leftWidth >= MIN_LEFT_PANEL_WIDTH);
  assert.ok(clampedTooWide.rightWidth >= MIN_RIGHT_PANEL_WIDTH);
  assert.ok(
    1120 - clampedTooWide.leftWidth - clampedTooWide.rightWidth - 48 >=
      MIN_CENTER_CANVAS_WIDTH
  );

  const tooSmall = clampPanelWidths({ leftWidth: 50, rightWidth: 100 }, 1440);
  assert.equal(tooSmall.leftWidth, MIN_LEFT_PANEL_WIDTH);
  assert.equal(tooSmall.rightWidth, MIN_RIGHT_PANEL_WIDTH);
});

test('parseStoredPanelWidths sanitizes invalid JSON and out-of-range numbers', () => {
  assert.deepEqual(parseStoredPanelWidths(null), {
    leftWidth: DEFAULT_LEFT_PANEL_WIDTH,
    rightWidth: DEFAULT_RIGHT_PANEL_WIDTH,
  });
  assert.deepEqual(parseStoredPanelWidths('{bad json'), {
    leftWidth: DEFAULT_LEFT_PANEL_WIDTH,
    rightWidth: DEFAULT_RIGHT_PANEL_WIDTH,
  });
  const parsed = parseStoredPanelWidths(
    JSON.stringify({ leftWidth: 999, rightWidth: 120 })
  );
  assert.equal(parsed.leftWidth, MAX_LEFT_PANEL_WIDTH);
  assert.equal(parsed.rightWidth, MIN_RIGHT_PANEL_WIDTH);
});
