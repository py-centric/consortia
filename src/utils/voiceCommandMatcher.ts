import type { CorporateEntity, Corporation } from '../types/corporate.ts';
import type { PolicyToggleKey } from './impactSimulation.ts';

export type VoiceImpactOperation =
  | 'enable'
  | 'disable'
  | 'toggle'
  | 'apply-all'
  | 'reset';

export interface VoiceImpactSimulationAction {
  kind: 'impact-simulation';
  operation: VoiceImpactOperation;
  policyKeys: PolicyToggleKey[];
  policyLabels: string[];
  summaryLabel: string;
  confidence: number;
  matchedPhrase: string;
}

export type VoiceCommandAction =
  | {
      kind: 'switch-corporation';
      corporation: Corporation;
      confidence: number;
      matchedPhrase: string;
    }
  | {
      kind: 'jump-to-entity';
      corporation: Corporation;
      entity: CorporateEntity;
      confidence: number;
      matchedPhrase: string;
    }
  | VoiceImpactSimulationAction;

export interface VoiceCandidateMatch {
  id: string;
  kind: 'corporation' | 'entity' | 'impact-simulation';
  label: string;
  sublabel: string;
  corporationId: string;
  entityId?: string;
  impactAction?: VoiceImpactSimulationAction;
  score: number;
}

export interface VoiceCommandResolution {
  rawTranscript: string;
  cleanedQuery: string;
  intentHint: 'corporation' | 'entity' | 'impact-simulation' | 'any';
  primaryAction: VoiceCommandAction | null;
  candidates: VoiceCandidateMatch[];
}

const LEADING_COMMAND_PATTERNS: Array<{
  regex: RegExp;
  hint: 'corporation' | 'entity' | 'any';
}> = [
  {
    regex: /^(?:please\s+)?(?:switch\s+to|change\s+to|select\s+company|open\s+company|view\s+company|show\s+company|load\s+company)\s+/i,
    hint: 'corporation',
  },
  {
    regex: /^(?:please\s+)?(?:find\s+entity|locate\s+entity|inspect\s+entity|jump\s+to|trace\s+to|who\s+is|where\s+is)\s+/i,
    hint: 'entity',
  },
  {
    regex: /^(?:please\s+)?(?:search\s+for|search|find|show\s+me|show|open|go\s+to|select|inspect|look\s+up|pull\s+up)\s+/i,
    hint: 'any',
  },
];

const TRAILING_FILLER_REGEX = /\s+(?:corporation|company|group|holdings|inc|incorporated|limited|ltd|plc|map|dashboard|profile|please)$/i;

export function normalizeSpeechText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,!?;:'"()[\]{}]/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractVoiceQueryAndIntent(transcript: string): {
  cleanedQuery: string;
  intentHint: 'corporation' | 'entity' | 'any';
} {
  let working = transcript
    .replace(/[.,!?;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  let intentHint: 'corporation' | 'entity' | 'any' = 'any';

  for (const rule of LEADING_COMMAND_PATTERNS) {
    if (rule.regex.test(working)) {
      working = working.replace(rule.regex, '').trim();
      intentHint = rule.hint;
      break;
    }
  }

  const stripped = working.replace(TRAILING_FILLER_REGEX, '').trim();
  return {
    cleanedQuery: stripped.length >= 2 ? stripped : working,
    intentHint,
  };
}

function diceBigramSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i += 1) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) ?? 0) + 1);
  }

  let intersection = 0;
  for (let i = 0; i < b.length - 1; i += 1) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) ?? 0;
    if (count > 0) {
      bigramsA.set(bg, count - 1);
      intersection += 1;
    }
  }

  return (2 * intersection) / (a.length - 1 + (b.length - 1));
}

function scoreNameMatch(queryNorm: string, targetRaw: string): number {
  const targetNorm = normalizeSpeechText(targetRaw);
  if (!queryNorm || !targetNorm) return 0;

  if (targetNorm === queryNorm) return 100;

  const targetCompact = targetNorm.replace(/\s+/g, '');
  const queryCompact = queryNorm.replace(/\s+/g, '');
  if (targetCompact === queryCompact) return 97;

  // Word-boundary startsWith
  if (targetNorm.startsWith(`${queryNorm} `) || targetNorm.endsWith(` ${queryNorm}`)) {
    return 91;
  }
  if (targetNorm.startsWith(queryNorm) && queryNorm.length >= 3) {
    return 86;
  }

  // Exact token presence
  const queryTokens = queryNorm.split(' ').filter((t) => t.length >= 2);
  const targetTokens = targetNorm.split(' ').filter((t) => t.length >= 2);

  if (queryTokens.length > 0 && targetTokens.length > 0) {
    let matchedTokens = 0;
    for (const qt of queryTokens) {
      if (
        targetTokens.some(
          (tt) =>
            tt === qt ||
            (qt.length >= 4 && tt.startsWith(qt)) ||
            (tt.length >= 4 && qt.startsWith(tt)) ||
            (qt.length >= 4 && diceBigramSimilarity(qt, tt) >= 0.76)
        )
      ) {
        matchedTokens += 1;
      }
    }

    if (matchedTokens === queryTokens.length) {
      return Math.min(89, 76 + queryTokens.length * 5);
    }
    if (matchedTokens > 0) {
      const ratio = matchedTokens / queryTokens.length;
      if (ratio >= 0.5) {
        return Math.round(52 + ratio * 24);
      }
    }
  }

  // Phonetic / spelling fuzzy fallback via Sørensen-Dice bigrams
  const similarity = diceBigramSimilarity(queryCompact, targetCompact);
  if (similarity >= 0.65) {
    return Math.round(similarity * 82);
  }

  return 0;
}

interface ImpactPolicyVoiceRule {
  key: PolicyToggleKey;
  label: string;
  phrases: string[];
  keywordGroups: string[][];
}

export const IMPACT_POLICY_VOICE_RULES: ImpactPolicyVoiceRule[] = [
  {
    key: 'increaseBoardDiversity',
    label: 'Increase Board Diversity & Independence',
    phrases: [
      'increase board diversity',
      'boost board diversity',
      'expand board diversity',
      'improve board diversity',
      'board diversity',
      'diversify board',
      'diversify the board',
      'more diverse board',
    ],
    keywordGroups: [
      ['board', 'diversity'],
      ['diversify', 'board'],
      ['diverse', 'directors'],
    ],
  },
  {
    key: 'divestHighRiskJurisdictions',
    label: 'Divest High-Risk Jurisdictions',
    phrases: [
      'divest high risk assets',
      'divest high risk jurisdictions',
      'divest risky assets',
      'divest offshore assets',
      'divest high risk subsidiaries',
      'divest high risk',
      'exit high risk jurisdictions',
      'exit high risk assets',
      'ring fence high risk',
      'sell high risk assets',
    ],
    keywordGroups: [
      ['divest', 'risk'],
      ['divest', 'assets'],
      ['divest', 'jurisdictions'],
      ['divest', 'offshore'],
      ['ring', 'fence', 'risk'],
    ],
  },
  {
    key: 'sustainabilityEsgAudit',
    label: 'Sustainability & ESG Audit',
    phrases: [
      'sustainability esg audit',
      'sustainability and esg audit',
      'sustainability audit',
      'esg audit',
      'environmental audit',
      'carbon reduction audit',
      'carbon reduction',
      'net zero audit',
      'climate audit',
    ],
    keywordGroups: [
      ['sustainability', 'audit'],
      ['esg', 'audit'],
      ['carbon', 'reduction'],
      ['environmental', 'impact', 'audit'],
    ],
  },
  {
    key: 'independentChairAndBoard',
    label: 'Separate Chair & CEO Roles',
    phrases: [
      'independent chair',
      'separate chair and ceo',
      'split chair and ceo',
      'independent board chair',
      'separate chair',
      'split chair',
      'board independence',
    ],
    keywordGroups: [
      ['independent', 'chair'],
      ['separate', 'chair'],
      ['split', 'chair'],
    ],
  },
  {
    key: 'adoptOneShareOneVote',
    label: 'Adopt One-Share, One-Vote Standard',
    phrases: [
      'one share one vote',
      'adopt one share one vote',
      'eliminate dual class',
      'remove dual class',
      'end dual class',
      'dual class reform',
      'voting rights reform',
    ],
    keywordGroups: [
      ['one', 'share', 'vote'],
      ['dual', 'class'],
    ],
  },
  {
    key: 'globalTaxAndComplianceDisclosure',
    label: 'Full Country-by-Country Tax Disclosure',
    phrases: [
      'tax disclosure',
      'global tax disclosure',
      'country by country tax',
      'tax transparency',
      'compliance disclosure',
    ],
    keywordGroups: [
      ['tax', 'disclosure'],
      ['tax', 'transparency'],
      ['country', 'tax'],
    ],
  },
  {
    key: 'esgAndRiskClawbackPay',
    label: 'Tie Executive Pay to Governance & ESG Clawbacks',
    phrases: [
      'executive clawbacks',
      'clawback pay',
      'esg clawbacks',
      'tie executive pay',
      'executive pay clawback',
      'governance clawbacks',
    ],
    keywordGroups: [
      ['executive', 'clawback'],
      ['executive', 'clawbacks'],
      ['pay', 'clawback'],
      ['pay', 'clawbacks'],
      ['esg', 'clawback'],
    ],
  },
];

const APPLY_ALL_REFORMS_PHRASES = [
  'apply all reforms',
  'enable all reforms',
  'activate all reforms',
  'apply all policies',
  'enable all policies',
  'activate all policies',
  'simulate all reforms',
  'turn on all reforms',
  'run all reforms',
  'full governance reform',
];

const RESET_SIMULATION_PHRASES = [
  'reset baseline',
  'reset simulation',
  'reset impact simulation',
  'clear simulation',
  'clear all reforms',
  'reset all reforms',
  'reset policies',
  'disable all reforms',
  'turn off all reforms',
  'restore baseline',
];

const DISABLE_COMMAND_REGEX =
  /\b(?:disable|turn\s+off|deactivate|remove|undo|cancel|stop|uncheck)\b/i;
const TOGGLE_COMMAND_REGEX = /\b(?:toggle|flip|switch)\b/i;

function normalizeImpactSpeech(input: string): string {
  return normalizeSpeechText(input.replace(/[-_/]/g, ' '));
}

/**
 * Recognizes hands-free voice commands targeting the Impact Simulation panel
 * (e.g., "Increase board diversity", "Divest high-risk assets", "Sustainability ESG audit",
 * "Apply all reforms", "Reset baseline", or multi-policy commands).
 */
export function matchImpactSimulationVoiceCommand(
  transcript: string
): VoiceImpactSimulationAction | null {
  const norm = normalizeImpactSpeech(transcript);
  if (!norm || norm.length < 4) return null;

  const tokens = new Set(norm.split(' ').filter(Boolean));

  // 1. Check Reset Baseline / Clear Simulation
  for (const phrase of RESET_SIMULATION_PHRASES) {
    if (norm.includes(phrase)) {
      return {
        kind: 'impact-simulation',
        operation: 'reset',
        policyKeys: [],
        policyLabels: [],
        summaryLabel: 'Reset Impact Simulation to baseline',
        confidence: 96,
        matchedPhrase: transcript.trim(),
      };
    }
  }

  // 2. Check Apply All Reforms
  for (const phrase of APPLY_ALL_REFORMS_PHRASES) {
    if (norm.includes(phrase)) {
      return {
        kind: 'impact-simulation',
        operation: 'apply-all',
        policyKeys: IMPACT_POLICY_VOICE_RULES.map((r) => r.key),
        policyLabels: IMPACT_POLICY_VOICE_RULES.map((r) => r.label),
        summaryLabel: 'Apply all 7 Impact Simulation reforms',
        confidence: 96,
        matchedPhrase: transcript.trim(),
      };
    }
  }

  // 3. Match one or more individual policy toggles
  const matchedRules: Array<{ rule: ImpactPolicyVoiceRule; score: number }> = [];

  for (const rule of IMPACT_POLICY_VOICE_RULES) {
    let bestScore = 0;

    for (const phrase of rule.phrases) {
      if (norm === phrase) {
        bestScore = Math.max(bestScore, 98);
      } else if (norm.includes(phrase)) {
        bestScore = Math.max(bestScore, 94);
      } else {
        const sim = diceBigramSimilarity(
          norm.replace(/\s+/g, ''),
          phrase.replace(/\s+/g, '')
        );
        if (sim >= 0.78) {
          bestScore = Math.max(bestScore, Math.round(sim * 94));
        }
      }
    }

    if (bestScore < 85) {
      for (const group of rule.keywordGroups) {
        const allPresent = group.every((kw) =>
          Array.from(tokens).some(
            (t) => t === kw || (kw.length >= 5 && t.startsWith(kw.slice(0, 5)))
          )
        );
        if (allPresent) {
          bestScore = Math.max(bestScore, 88);
        }
      }
    }

    if (bestScore >= 82) {
      matchedRules.push({ rule, score: bestScore });
    }
  }

  if (matchedRules.length === 0) {
    return null;
  }

  const operation: VoiceImpactOperation = DISABLE_COMMAND_REGEX.test(norm)
    ? 'disable'
    : TOGGLE_COMMAND_REGEX.test(norm)
      ? 'toggle'
      : 'enable';

  const policyKeys = matchedRules.map((m) => m.rule.key);
  const policyLabels = matchedRules.map((m) => m.rule.label);
  const avgConfidence = Math.round(
    matchedRules.reduce((sum, m) => sum + m.score, 0) / matchedRules.length
  );

  const verb =
    operation === 'disable'
      ? 'Disable'
      : operation === 'toggle'
        ? 'Toggle'
        : 'Activate';
  const summaryLabel = `${verb}: ${policyLabels.join(' + ')}`;

  return {
    kind: 'impact-simulation',
    operation,
    policyKeys,
    policyLabels,
    summaryLabel,
    confidence: Math.min(99, avgConfidence),
    matchedPhrase: transcript.trim(),
  };
}

/**
 * Pure state transition applying a matched Impact Simulation voice command
 * to the currently active policy toggles.
 */
export function applyVoiceImpactCommand(
  currentPolicies: PolicyToggleKey[],
  action: VoiceImpactSimulationAction
): PolicyToggleKey[] {
  if (action.operation === 'reset') {
    return [];
  }
  if (action.operation === 'apply-all') {
    return IMPACT_POLICY_VOICE_RULES.map((rule) => rule.key);
  }
  const next = new Set<PolicyToggleKey>(currentPolicies);
  for (const key of action.policyKeys) {
    if (action.operation === 'disable') {
      next.delete(key);
    } else if (action.operation === 'toggle') {
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
    } else {
      next.add(key);
    }
  }
  return Array.from(next);
}

/**
 * Resolves a spoken voice search transcript against Impact Simulation policy
 * commands as well as all tracked corporations and corporate entities
 * (subsidiaries, JVs, executives, board members), returning both the top
 * automatic action and ranked disambiguation candidates.
 */
export function resolveVoiceSearchCommand(
  transcript: string,
  corporations: Corporation[],
  activeCorporationId?: string
): VoiceCommandResolution {
  const rawTranscript = transcript.trim();

  // Prioritize explicit Impact Simulation voice commands hands-free
  const impactAction = matchImpactSimulationVoiceCommand(rawTranscript);
  if (impactAction) {
    const impactCandidate: VoiceCandidateMatch = {
      id: `impact:${impactAction.operation}:${impactAction.policyKeys.join('+') || 'baseline'}`,
      kind: 'impact-simulation',
      label: impactAction.summaryLabel,
      sublabel: 'Impact Simulation · Hands-Free Policy Command',
      corporationId: activeCorporationId ?? corporations[0]?.id ?? '',
      impactAction,
      score: impactAction.confidence,
    };

    return {
      rawTranscript,
      cleanedQuery: rawTranscript,
      intentHint: 'impact-simulation',
      primaryAction: impactAction,
      candidates: [impactCandidate],
    };
  }

  const { cleanedQuery, intentHint } = extractVoiceQueryAndIntent(rawTranscript);
  const queryNorm = normalizeSpeechText(cleanedQuery);

  if (!queryNorm || queryNorm.length < 2) {
    return {
      rawTranscript,
      cleanedQuery,
      intentHint,
      primaryAction: null,
      candidates: [],
    };
  }

  const candidates: VoiceCandidateMatch[] = [];
  const corpMap = new Map<string, Corporation>();

  for (const corp of corporations) {
    corpMap.set(corp.id, corp);

    const tickerClean = corp.ticker.split('.')[0] ?? corp.ticker;
    const corpScores = [
      scoreNameMatch(queryNorm, corp.shortName),
      scoreNameMatch(queryNorm, corp.name),
      scoreNameMatch(queryNorm, corp.id),
      queryNorm === normalizeSpeechText(corp.ticker) ||
      queryNorm === normalizeSpeechText(tickerClean)
        ? 95
        : 0,
    ];
    let bestCorpScore = Math.max(...corpScores);
    if (bestCorpScore > 0 && intentHint === 'corporation') {
      bestCorpScore = Math.min(100, bestCorpScore + 5);
    }

    if (bestCorpScore >= 48) {
      candidates.push({
        id: `corp:${corp.id}`,
        kind: 'corporation',
        label: corp.name,
        sublabel: `Corporation · ${corp.ticker} · ${corp.country}`,
        corporationId: corp.id,
        score: bestCorpScore,
      });
    }

    for (const entity of corp.entities) {
      // Avoid duplicating the parent holding node if it has the exact same name as the corporation
      const isRootDuplicate =
        entity.id === corp.rootEntityId &&
        normalizeSpeechText(entity.name) === normalizeSpeechText(corp.name);
      if (isRootDuplicate && intentHint !== 'entity') {
        continue;
      }

      let entityScore = Math.max(
        scoreNameMatch(queryNorm, entity.name),
        entity.roleOrSector.length <= 36
          ? Math.round(scoreNameMatch(queryNorm, entity.roleOrSector) * 0.72)
          : 0
      );

      if (entityScore > 0) {
        if (intentHint === 'entity') {
          entityScore = Math.min(100, entityScore + 4);
        }
        if (activeCorporationId && corp.id === activeCorporationId) {
          entityScore = Math.min(100, entityScore + 2);
        }
      }

      if (entityScore >= 50) {
        candidates.push({
          id: `entity:${corp.id}:${entity.id}`,
          kind: 'entity',
          label: entity.name,
          sublabel: `${entity.roleOrSector} · ${corp.shortName}`,
          corporationId: corp.id,
          entityId: entity.id,
          score: entityScore,
        });
      }
    }
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.kind !== b.kind) {
      return intentHint === 'entity'
        ? a.kind === 'entity'
          ? -1
          : 1
        : a.kind === 'corporation'
          ? -1
          : 1;
    }
    return a.label.localeCompare(b.label);
  });

  const topCandidates = candidates.slice(0, 8);
  const top = topCandidates[0];

  if (!top || top.score < 54) {
    return {
      rawTranscript,
      cleanedQuery,
      intentHint,
      primaryAction: null,
      candidates: topCandidates,
    };
  }

  const matchedCorp = corpMap.get(top.corporationId);
  if (!matchedCorp) {
    return {
      rawTranscript,
      cleanedQuery,
      intentHint,
      primaryAction: null,
      candidates: topCandidates,
    };
  }

  if (top.kind === 'corporation') {
    return {
      rawTranscript,
      cleanedQuery,
      intentHint,
      primaryAction: {
        kind: 'switch-corporation',
        corporation: matchedCorp,
        confidence: top.score,
        matchedPhrase: cleanedQuery,
      },
      candidates: topCandidates,
    };
  }

  const matchedEntity =
    matchedCorp.entities.find((e) => e.id === top.entityId) ?? matchedCorp.entities[0];
  return {
    rawTranscript,
    cleanedQuery,
    intentHint,
    primaryAction: {
      kind: 'jump-to-entity',
      corporation: matchedCorp,
      entity: matchedEntity,
      confidence: top.score,
      matchedPhrase: cleanedQuery,
    },
    candidates: topCandidates,
  };
}
