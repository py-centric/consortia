/**
 * Provider-agnostic hexagonal port interface for Consortia AI intelligence workflows.
 * Replaces direct server-side vendor GenAI SDK coupling and model slugs
 * so consumers can bind sovereign Litestar/Ollama/vLLM, OpenAI-compatible, or deterministic
 * offline adapters without modifying domain logic.
 */

import type { BoardSentimentResponse } from '../utils/boardSentimentAnalysis.ts';
import type { ComplianceAlertsPollResponse } from '../utils/complianceAlertsStream.ts';
import type { ComplianceFeedResponse } from '../utils/complianceFeed.ts';
import type { EntityLogoPromptInput } from '../utils/entityLogoGenerator.ts';
import type { ExecutiveCompensationResponse } from '../utils/executivePayPerformance.ts';
import type { CorporateNewsResponse } from '../utils/newsTicker.ts';
import type { RegulatoryComplianceResponse } from '../utils/regulatoryCompliance.ts';
import type { RegulatoryFilingTimelineResponse } from '../utils/regulatoryFilingTimeline.ts';
import type {
  ComparativeSectorBenchmarkResponse,
  MarketBenchmarkId,
} from '../utils/sectorBenchmarkComparison.ts';
import type {
  CorporateStrategicDossier,
  StrategicAiInsightsResponse,
} from '../utils/strategicAiInsights.ts';

export interface AiAdapterMetadata {
  providerId: string;
  modelId: string;
}

export interface GroundedCorporationQuery {
  corporationId: string;
  corporationName: string;
  ticker: string;
  country?: string;
  sector?: string;
  keyEntities?: string[];
}

export interface BoardSentimentQuery extends GroundedCorporationQuery {
  boardMembers: string[];
  customSnippet?: string;
}

export interface SectorBenchmarkQuery {
  sectorKey: string;
  sectorLabel: string;
  sectorIndexName: string;
  sectorIndexTicker: string;
  benchmarkId: MarketBenchmarkId;
  benchmarkLabel: string;
  benchmarkTicker: string;
}

export interface VoiceTranscriptionRequest {
  audioBase64: string;
  mimeType: string;
  languageHint?: string;
}

export interface VoiceTranscriptionResult {
  transcript: string;
  confidence?: number;
  providerId: string;
}

export interface EntityLogoGenerationResult {
  dataUri: string;
  mimeType: string;
  providerId: string;
}

export interface CorporateIntelligenceAiPort {
  readonly metadata: AiAdapterMetadata;

  generateStrategicInsights(
    dossier: CorporateStrategicDossier
  ): Promise<StrategicAiInsightsResponse>;

  analyzeBoardSentiment(
    query: BoardSentimentQuery
  ): Promise<BoardSentimentResponse>;

  fetchCorporateNews(
    query: GroundedCorporationQuery
  ): Promise<CorporateNewsResponse>;

  fetchRegulatoryCompliance(
    query: GroundedCorporationQuery
  ): Promise<RegulatoryComplianceResponse>;

  fetchComplianceFeed(
    query: GroundedCorporationQuery
  ): Promise<ComplianceFeedResponse>;

  pollComplianceAlerts(
    query: GroundedCorporationQuery
  ): Promise<ComplianceAlertsPollResponse>;

  fetchRegulatoryFilingsTimeline(
    query: GroundedCorporationQuery
  ): Promise<RegulatoryFilingTimelineResponse>;

  fetchExecutiveCompensation(
    query: GroundedCorporationQuery & { defaultCeoName: string }
  ): Promise<ExecutiveCompensationResponse>;

  fetchSectorBenchmark(
    query: SectorBenchmarkQuery
  ): Promise<ComparativeSectorBenchmarkResponse>;

  transcribeVoiceCommand?(
    request: VoiceTranscriptionRequest
  ): Promise<VoiceTranscriptionResult>;

  generateEntityLogo?(
    input: EntityLogoPromptInput
  ): Promise<EntityLogoGenerationResult>;
}
