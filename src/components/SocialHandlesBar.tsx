import { Check, Copy, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import {
  SOCIAL_PLATFORM_LABELS,
  type SocialMediaHandle,
  type SocialPlatform,
} from '../data/socialHandles';
import { Tooltip } from './Tooltip';

interface SocialHandlesBarProps {
  handles: SocialMediaHandle[];
  label?: string;
  compact?: boolean;
  testId?: string;
}

const PLATFORM_ACCENT: Record<SocialPlatform, string> = {
  x: 'text-slate-900',
  instagram: 'text-rose-700',
  linkedin: 'text-sky-800',
  youtube: 'text-red-700',
  tiktok: 'text-slate-900',
};

export function SocialHandlesBar({
  handles,
  label = 'Official Handles',
  compact = false,
  testId = 'social-handles-bar',
}: SocialHandlesBarProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!handles || handles.length === 0) {
    return null;
  }

  const handleCopy = (item: SocialMediaHandle) => {
    const key = `${item.platform}:${item.handle}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(item.handle).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  return (
    <div
      data-testid={testId}
      aria-label={label}
      className={`rounded-xl bg-white/70 border border-slate-200/80 ${
        compact ? 'px-2.5 py-2 space-y-1.5' : 'px-3.5 py-2.5 space-y-2'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
          {handles.length} verified
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {handles.map((item) => {
          const meta = SOCIAL_PLATFORM_LABELS[item.platform];
          const key = `${item.platform}:${item.handle}`;
          const isCopied = copiedKey === key;

          return (
            <div
              key={key}
              className="inline-flex items-center rounded-lg bg-white/95 border border-slate-200/90 overflow-hidden shadow-2xs max-w-full"
            >
              <Tooltip
                content={`Open ${meta.label}`}
                detail={item.url}
                placement="top"
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid={`social-handle-link-${item.platform}`}
                  className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] hover:bg-indigo-50/70 transition-colors min-w-0"
                >
                  <span
                    className={`font-mono text-[10px] font-bold uppercase shrink-0 ${PLATFORM_ACCENT[item.platform]}`}
                  >
                    {meta.shortLabel}
                  </span>
                  <span className="font-mono text-[11px] font-medium text-slate-800 truncate max-w-[140px]">
                    {item.handle}
                  </span>
                  <ExternalLink
                    className="w-2.5 h-2.5 text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              </Tooltip>

              <Tooltip
                content={isCopied ? 'Copied to clipboard' : `Copy ${item.handle}`}
                placement="top"
              >
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  aria-label={`Copy ${meta.label} handle ${item.handle}`}
                  className="px-1.5 py-1 border-l border-slate-200/80 text-slate-400 hover:text-indigo-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  {isCopied ? (
                    <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3 h-3" aria-hidden="true" />
                  )}
                </button>
              </Tooltip>
            </div>
          );
        })}
      </div>
    </div>
  );
}
