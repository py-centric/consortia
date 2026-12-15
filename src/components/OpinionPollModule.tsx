import { CheckCircle2, RotateCcw, Vote } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  computePollWithUserVote,
  getPollsForCorporation,
  VOTER_PERSONAS,
  type VoterPersona,
} from '../utils/opinionPolls';

interface OpinionPollModuleProps {
  corporation: Corporation;
}

const STORAGE_KEY = 'consortia_opinion_polls_v1';

type SavedVoteMap = Record<string, { optionId: string; persona: VoterPersona }>;

function readStoredVotes(): SavedVoteMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as SavedVoteMap) : {};
  } catch {
    return {};
  }
}

function getQuorumColorClass(status: 'Supermajority' | 'Majority Lead' | 'Contested Split'): string {
  if (status === 'Supermajority') return 'text-emerald-700';
  if (status === 'Contested Split') return 'text-amber-700';
  return 'text-purple-700';
}

export function OpinionPollModule({ corporation }: OpinionPollModuleProps) {
  const polls = useMemo(() => getPollsForCorporation(corporation), [corporation]);
  const [activePollIndex, setActivePollIndex] = useState(0);
  const [persona, setPersona] = useState<VoterPersona>('institutional');
  const [savedVotes, setSavedVotes] = useState<SavedVoteMap>(() => readStoredVotes());
  const [stagedOptionId, setStagedOptionId] = useState<string | null>(null);
  const [justCastNotice, setJustCastNotice] = useState(false);

  useEffect(() => {
    setActivePollIndex(0);
    setJustCastNotice(false);
  }, [corporation.id]);

  const activePoll = polls[activePollIndex] ?? polls[0];
  const voteKey = `${corporation.id}::${activePoll.id}`;
  const persistedSelection = savedVotes[voteKey] ?? null;

  useEffect(() => {
    setStagedOptionId(persistedSelection?.optionId ?? activePoll.options[0]?.id ?? null);
    setJustCastNotice(false);
  }, [voteKey, persistedSelection?.optionId, activePoll]);

  const computed = useMemo(
    () => computePollWithUserVote(activePoll, persistedSelection),
    [activePoll, persistedSelection]
  );

  const activePersonaMeta =
    VOTER_PERSONAS.find((p) => p.id === persona) ?? VOTER_PERSONAS[0];

  const handleCastVote = () => {
    if (!stagedOptionId) return;
    const next: SavedVoteMap = {
      ...savedVotes,
      [voteKey]: { optionId: stagedOptionId, persona },
    };
    setSavedVotes(next);
    setJustCastNotice(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleResetVote = () => {
    const next = { ...savedVotes };
    delete next[voteKey];
    setSavedVotes(next);
    setJustCastNotice(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  };

  return (
    <section
      data-testid="opinion-poll-module"
      aria-labelledby="opinion-poll-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Vote className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
              <span>Simulated Shareholder Ballot</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{activePoll.resolutionCode}</span>
            <span aria-hidden="true">·</span>
            <span>{activePoll.closingLabel}</span>
          </div>
          <h2
            id="opinion-poll-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Governance &amp; Strategic Opinion Poll
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cast simulated proxy votes on board governance resolutions and strategic capital mandates for {corporation.shortName}
          </p>
        </div>

        {/* Ballot Switcher Tabs */}
        <div
          role="tablist"
          aria-label="Select governance poll resolution"
          className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs overflow-x-auto"
        >
          {polls.map((poll, idx) => {
            const isActive = idx === activePollIndex;
            const hasVoted = Boolean(savedVotes[`${corporation.id}::${poll.id}`]);
            return (
              <button
                key={poll.id}
                type="button"
                role="tab"
                data-testid={`poll-tab-${idx}`}
                aria-selected={isActive}
                onClick={() => setActivePollIndex(idx)}
                className={`px-3.5 py-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
                  isActive ? 'm3-glass-pill-active' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {poll.resolutionCode}
                {hasVoted ? ' · Voted' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Active Ballot & Voting Left, Consensus Summary & Persona Controls Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70">
        {/* Left: Question, Option Cards & Live Tallies */}
        <div className="lg:col-span-8 p-6 flex flex-col gap-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-purple-800 uppercase tracking-wider">
                {activePoll.category}
              </span>
              <span
                data-testid="poll-total-votes"
                className="font-mono tabular-nums text-slate-600"
              >
                {computed.totalVotes.toLocaleString()} simulated votes cast
              </span>
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-950">
              {activePoll.title}
            </h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-3xl">
              {activePoll.summary}
            </p>
          </div>

          <div className="space-y-3" role="radiogroup" aria-label={activePoll.title}>
            {computed.computedOptions.map((opt) => {
              const isStaged = stagedOptionId === opt.id;
              const isLeading = computed.leadingOption.id === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isStaged}
                  data-testid={`poll-option-${opt.id}`}
                  onClick={() => {
                    setStagedOptionId(opt.id);
                    setJustCastNotice(false);
                  }}
                  className={`w-full text-left rounded-2xl p-4 border transition-all ${
                    isStaged
                      ? 'bg-white/95 border-purple-400 shadow-sm ring-2 ring-purple-500/15'
                      : 'bg-white/60 border-white/85 hover:bg-white/85'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isStaged
                            ? 'border-purple-700 bg-purple-700'
                            : 'border-slate-300 bg-white'
                        }`}
                        aria-hidden="true"
                      >
                        {isStaged && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <span className="text-sm font-semibold text-slate-950">
                        {opt.label}
                      </span>
                      {opt.isUserChoice && (
                        <span
                          data-testid={`poll-your-vote-${opt.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-purple-800"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Your Vote
                        </span>
                      )}
                    </div>

                    <div className="font-mono text-xs tabular-nums shrink-0">
                      <span className="font-bold text-slate-950">{opt.sharePct.toFixed(1)}%</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="text-slate-600">{opt.votes.toLocaleString()} votes</span>
                    </div>
                  </div>

                  <p className="mt-1.5 pl-6.5 text-xs text-slate-600">{opt.rationale}</p>

                  <div className="mt-3 pl-6.5">
                    <div className="h-2 w-full rounded-full bg-purple-100/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          opt.isUserChoice
                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600'
                            : isLeading
                              ? 'bg-purple-600'
                              : 'bg-purple-300'
                        }`}
                        style={{ width: `${Math.max(2, opt.sharePct)}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Voter Persona Weight, Cast Vote Action & Consensus Telemetry */}
        <div className="lg:col-span-4 p-6 bg-white/35 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-medium text-slate-500 mb-2">
                Select Simulated Voter Persona
              </div>
              <div className="space-y-2" role="group" aria-label="Voter persona weight">
                {VOTER_PERSONAS.map((item) => {
                  const isSelected = persona === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`poll-persona-${item.id}`}
                      aria-pressed={isSelected}
                      onClick={() => setPersona(item.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-2xl border text-xs transition-all flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                          : 'bg-white/75 text-slate-800 border-white/85 hover:bg-white'
                      }`}
                    >
                      <span className="font-semibold">{item.label.split(' (')[0]}</span>
                      <span
                        className={`font-mono tabular-nums ${
                          isSelected ? 'text-purple-100' : 'text-slate-500'
                        }`}
                      >
                        +{item.weight} votes
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200/70 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Consensus Status</span>
                <span
                  data-testid="poll-quorum-status"
                  className={`font-mono font-bold ${getQuorumColorClass(computed.quorumStatus)}`}
                >
                  {computed.quorumStatus}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-slate-500 shrink-0">Leading Direction</span>
                <span className="font-semibold text-slate-950 text-right">
                  {computed.leadingOption.label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Leading Share</span>
                <span className="font-mono font-bold text-purple-900 tabular-nums">
                  {computed.leadingOption.sharePct.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/70 space-y-2.5">
            <button
              type="button"
              data-testid="poll-cast-vote-btn"
              onClick={handleCastVote}
              disabled={!stagedOptionId}
              className="m3-expressive-btn-primary w-full py-2.5 px-4 text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Vote className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {persistedSelection
                  ? `Update Vote (+${activePersonaMeta.weight} votes)`
                  : `Cast Simulated Vote (+${activePersonaMeta.weight} votes)`}
              </span>
            </button>

            {persistedSelection && (
              <button
                type="button"
                data-testid="poll-reset-vote-btn"
                onClick={handleResetVote}
                className="m3-expressive-btn-tonal w-full py-2 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Recorded Vote</span>
              </button>
            )}

            {justCastNotice && (
              <div
                data-testid="poll-vote-confirmed"
                className="text-center text-[11px] font-medium text-emerald-700"
              >
                Simulated vote recorded and weighted into {activePoll.resolutionCode} consensus.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
