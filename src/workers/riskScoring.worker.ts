import type { Corporation } from '../types/corporate.ts';
import {
  calculateAllCorporationsRisk,
  type AggregatedCorporationRisk,
} from '../utils/aggregatedRisk.ts';

export interface RiskScoringRequest {
  requestId: number;
  corporations: Corporation[];
}

export interface RiskScoringResponse {
  requestId: number;
  scores: Record<string, AggregatedCorporationRisk>;
}

self.addEventListener('message', (event: MessageEvent<RiskScoringRequest>) => {
  const { requestId, corporations } = event.data;
  const scores = calculateAllCorporationsRisk(corporations);
  const response: RiskScoringResponse = { requestId, scores };
  self.postMessage(response);
});
