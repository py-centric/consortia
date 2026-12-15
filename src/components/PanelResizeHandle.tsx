import { useRef, useState } from 'react';
import { Tooltip } from './Tooltip';

interface PanelResizeHandleProps {
  side: 'left' | 'right';
  currentWidth: number;
  minWidth: number;
  maxWidth: number;
  onResizeDelta: (deltaPx: number) => void;
  onResetWidth: () => void;
}

/**
 * Accessible desktop split-panel drag handle (`role="separator"`).
 * Supports smooth pointer-capture dragging, keyboard ArrowLeft/ArrowRight stepping,
 * and double-click to reset to default panel width.
 */
export function PanelResizeHandle({
  side,
  currentWidth,
  minWidth,
  maxWidth,
  onResizeDelta,
  onResetWidth,
}: PanelResizeHandleProps) {
  const [isDragging, setIsDragging] = useState(false);
  const lastClientXRef = useRef<number | null>(null);

  const label =
    side === 'left'
      ? 'Resize corporations sidebar'
      : 'Resize entity dossier inspector';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lastClientXRef.current = e.clientX;
    setIsDragging(true);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastClientXRef.current === null) return;
    const dx = e.clientX - lastClientXRef.current;
    if (dx === 0) return;
    lastClientXRef.current = e.clientX;
    // Left panel grows when dragging right (+dx); right panel grows when dragging left (-dx)
    onResizeDelta(side === 'left' ? dx : -dx);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastClientXRef.current === null) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    lastClientXRef.current = null;
    setIsDragging(false);
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 32 : 16;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onResizeDelta(side === 'left' ? step : -step);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onResizeDelta(side === 'left' ? -step : step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onResetWidth();
    }
  };

  return (
    <Tooltip
      content={
        side === 'left'
          ? `Resize Sidebar (${currentWidth}px)`
          : `Resize Inspector (${currentWidth}px)`
      }
      detail="Drag to resize · Double-click to reset"
      placement="top"
      disabled={isDragging}
    >
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={label}
        aria-valuenow={currentWidth}
        aria-valuemin={minWidth}
        aria-valuemax={maxWidth}
        data-testid={`panel-resize-handle-${side}`}
        data-dragging={isDragging ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={onResetWidth}
        onKeyDown={handleKeyDown}
        className="hidden lg:flex items-center justify-center w-3 shrink-0 cursor-col-resize group select-none focus-visible:outline-none z-20"
      >
        <div
          aria-hidden="true"
          className={`w-1 rounded-full transition-all duration-150 ${
            isDragging
              ? 'h-20 bg-indigo-600 shadow-[0_0_12px_rgba(79,70,229,0.55)]'
              : 'h-12 bg-slate-300/80 group-hover:h-16 group-hover:bg-indigo-500/85 group-focus-visible:h-16 group-focus-visible:bg-indigo-600'
          }`}
        />
      </div>
    </Tooltip>
  );
}
