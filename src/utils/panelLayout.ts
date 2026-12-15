export interface WorkspacePanelWidths {
  leftWidth: number;
  rightWidth: number;
}

export const PANEL_WIDTHS_STORAGE_KEY = 'consortia:workspace-panel-widths-v1';

export const DEFAULT_LEFT_PANEL_WIDTH = 272;
export const MIN_LEFT_PANEL_WIDTH = 216;
export const MAX_LEFT_PANEL_WIDTH = 420;

export const DEFAULT_RIGHT_PANEL_WIDTH = 348;
export const MIN_RIGHT_PANEL_WIDTH = 300;
export const MAX_RIGHT_PANEL_WIDTH = 540;

export const MIN_CENTER_CANVAS_WIDTH = 420;

export const DEFAULT_PANEL_WIDTHS: WorkspacePanelWidths = {
  leftWidth: DEFAULT_LEFT_PANEL_WIDTH,
  rightWidth: DEFAULT_RIGHT_PANEL_WIDTH,
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Clamps left & right panel widths cleanly within ergonomic bounds while guaranteeing
 * the central NetworkGraph / main canvas never collapses below MIN_CENTER_CANVAS_WIDTH.
 */
export function clampPanelWidths(
  candidate: WorkspacePanelWidths,
  viewportWidth: number,
  options: {
    hasLeftPanel?: boolean;
    hasRightPanel?: boolean;
    priority?: 'left' | 'right';
  } = {}
): WorkspacePanelWidths {
  const {
    hasLeftPanel = true,
    hasRightPanel = true,
    priority = 'left',
  } = options;

  let leftWidth = clamp(
    candidate.leftWidth,
    MIN_LEFT_PANEL_WIDTH,
    MAX_LEFT_PANEL_WIDTH
  );
  let rightWidth = clamp(
    candidate.rightWidth,
    MIN_RIGHT_PANEL_WIDTH,
    MAX_RIGHT_PANEL_WIDTH
  );

  if (!Number.isFinite(viewportWidth) || viewportWidth < 1024) {
    return { leftWidth, rightWidth };
  }

  // Reserve outer padding + drag handle widths (~48px) plus minimum center viewport
  const availableForPanels = Math.max(
    MIN_LEFT_PANEL_WIDTH + MIN_RIGHT_PANEL_WIDTH,
    viewportWidth - MIN_CENTER_CANVAS_WIDTH - 48
  );

  if (hasLeftPanel && hasRightPanel && leftWidth + rightWidth > availableForPanels) {
    const excess = leftWidth + rightWidth - availableForPanels;
    if (priority === 'left') {
      const reducedRight = Math.max(MIN_RIGHT_PANEL_WIDTH, rightWidth - excess);
      const remaining = excess - (rightWidth - reducedRight);
      rightWidth = reducedRight;
      leftWidth = Math.max(MIN_LEFT_PANEL_WIDTH, leftWidth - remaining);
    } else {
      const reducedLeft = Math.max(MIN_LEFT_PANEL_WIDTH, leftWidth - excess);
      const remaining = excess - (leftWidth - reducedLeft);
      leftWidth = reducedLeft;
      rightWidth = Math.max(MIN_RIGHT_PANEL_WIDTH, rightWidth - remaining);
    }
  } else if (hasLeftPanel && !hasRightPanel) {
    const maxAllowed = Math.max(
      MIN_LEFT_PANEL_WIDTH,
      Math.min(MAX_LEFT_PANEL_WIDTH, viewportWidth - MIN_CENTER_CANVAS_WIDTH - 36)
    );
    leftWidth = clamp(leftWidth, MIN_LEFT_PANEL_WIDTH, maxAllowed);
  } else if (!hasLeftPanel && hasRightPanel) {
    const maxAllowed = Math.max(
      MIN_RIGHT_PANEL_WIDTH,
      Math.min(MAX_RIGHT_PANEL_WIDTH, viewportWidth - MIN_CENTER_CANVAS_WIDTH - 36)
    );
    rightWidth = clamp(rightWidth, MIN_RIGHT_PANEL_WIDTH, maxAllowed);
  }

  return { leftWidth, rightWidth };
}

export function parseStoredPanelWidths(
  raw: string | null | undefined
): WorkspacePanelWidths {
  if (!raw) return DEFAULT_PANEL_WIDTHS;
  try {
    const parsed = JSON.parse(raw) as Partial<WorkspacePanelWidths> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_PANEL_WIDTHS;
    return {
      leftWidth: clamp(
        typeof parsed.leftWidth === 'number'
          ? parsed.leftWidth
          : DEFAULT_LEFT_PANEL_WIDTH,
        MIN_LEFT_PANEL_WIDTH,
        MAX_LEFT_PANEL_WIDTH
      ),
      rightWidth: clamp(
        typeof parsed.rightWidth === 'number'
          ? parsed.rightWidth
          : DEFAULT_RIGHT_PANEL_WIDTH,
        MIN_RIGHT_PANEL_WIDTH,
        MAX_RIGHT_PANEL_WIDTH
      ),
    };
  } catch {
    return DEFAULT_PANEL_WIDTHS;
  }
}
