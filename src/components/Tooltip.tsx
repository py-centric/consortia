import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

interface TooltipProps {
  /** Primary tooltip text or rich content */
  content: ReactNode;
  /** Optional secondary line (e.g. keyboard hint or scale detail) */
  detail?: string;
  placement?: TooltipPlacement;
  delayMs?: number;
  disabled?: boolean;
  /** Single focusable/hoverable trigger element */
  children: ReactElement<Record<string, unknown>>;
}

interface FloatingCoords {
  top: number;
  left: number;
  resolvedPlacement: TooltipPlacement;
}

/**
 * Portal-rendered, viewport-aware accessible tooltip (`role="tooltip"`).
 * Automatically flips/clamps within viewport bounds so it never clips inside
 * overflow-hidden toolbars, sidebars, or scroll containers.
 */
export function Tooltip({
  content,
  detail,
  placement = 'top',
  delayMs = 130,
  disabled = false,
  children,
}: TooltipProps) {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<FloatingCoords | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const computePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl || typeof window === 'undefined') return;
    const rect = triggerEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const tipW = tooltipRef.current?.offsetWidth ?? 210;
    const tipH = tooltipRef.current?.offsetHeight ?? 44;
    const gap = 8;
    const margin = 10;

    let resolved: TooltipPlacement = placement;
    if (placement === 'top' && rect.top - tipH - gap < margin) {
      resolved = 'bottom';
    } else if (
      placement === 'bottom' &&
      rect.bottom + tipH + gap > window.innerHeight - margin
    ) {
      resolved = 'top';
    } else if (placement === 'left' && rect.left - tipW - gap < margin) {
      resolved = 'right';
    } else if (
      placement === 'right' &&
      rect.right + tipW + gap > window.innerWidth - margin
    ) {
      resolved = 'left';
    }

    let top = 0;
    let left = 0;

    if (resolved === 'top') {
      top = rect.top - tipH - gap;
      left = rect.left + rect.width / 2 - tipW / 2;
    } else if (resolved === 'bottom') {
      top = rect.bottom + gap;
      left = rect.left + rect.width / 2 - tipW / 2;
    } else if (resolved === 'left') {
      top = rect.top + rect.height / 2 - tipH / 2;
      left = rect.left - tipW - gap;
    } else {
      top = rect.top + rect.height / 2 - tipH / 2;
      left = rect.right + gap;
    }

    const clampedLeft = Math.max(
      margin,
      Math.min(window.innerWidth - tipW - margin, left)
    );
    const clampedTop = Math.max(
      margin,
      Math.min(window.innerHeight - tipH - margin, top)
    );

    setCoords({
      top: clampedTop,
      left: clampedLeft,
      resolvedPlacement: resolved,
    });
  }, [placement]);

  const scheduleOpen = useCallback(() => {
    if (disabled) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      setOpen(true);
    }, delayMs);
  }, [clearTimer, delayMs, disabled]);

  const handleClose = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  useEffect(() => {
    if (!open) return;
    computePosition();
    const rafId = window.requestAnimationFrame(computePosition);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('scroll', computePosition, true);
    window.addEventListener('resize', computePosition);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', computePosition, true);
      window.removeEventListener('resize', computePosition);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [computePosition, handleClose, open]);

  useEffect(() => clearTimer, [clearTimer]);

  if (!isValidElement(children) || disabled) {
    return children;
  }

  const origProps = children.props as Record<string, unknown>;
  const origMouseEnter = origProps.onMouseEnter as
    | ((e: React.MouseEvent) => void)
    | undefined;
  const origMouseLeave = origProps.onMouseLeave as
    | ((e: React.MouseEvent) => void)
    | undefined;
  const origFocus = origProps.onFocus as
    | ((e: React.FocusEvent) => void)
    | undefined;
  const origBlur = origProps.onBlur as
    | ((e: React.FocusEvent) => void)
    | undefined;
  const origPointerDown = origProps.onPointerDown as
    | ((e: React.PointerEvent) => void)
    | undefined;

  const enhancedChild = cloneElement(children, {
    onMouseEnter: (e: React.MouseEvent) => {
      triggerRef.current = e.currentTarget as HTMLElement;
      scheduleOpen();
      origMouseEnter?.(e);
    },
    onMouseLeave: (e: React.MouseEvent) => {
      handleClose();
      origMouseLeave?.(e);
    },
    onFocus: (e: React.FocusEvent) => {
      triggerRef.current = e.currentTarget as HTMLElement;
      scheduleOpen();
      origFocus?.(e);
    },
    onBlur: (e: React.FocusEvent) => {
      handleClose();
      origBlur?.(e);
    },
    onPointerDown: (e: React.PointerEvent) => {
      handleClose();
      origPointerDown?.(e);
    },
    'aria-describedby': open
      ? [origProps['aria-describedby'], tooltipId].filter(Boolean).join(' ')
      : origProps['aria-describedby'],
  });

  return (
    <>
      {enhancedChild}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            data-testid="app-tooltip"
            style={{
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              visibility: coords ? 'visible' : 'hidden',
            }}
            className="z-[90] pointer-events-none max-w-[260px] rounded-xl bg-slate-900/95 text-white px-2.5 py-1.5 text-[11px] leading-snug shadow-[0_12px_28px_-8px_rgba(15,23,42,0.5)] border border-white/15 backdrop-blur-md transition-opacity duration-120"
          >
            <div className="font-medium text-white">{content}</div>
            {detail && (
              <div className="mt-0.5 text-[10px] text-slate-300 leading-tight">
                {detail}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
