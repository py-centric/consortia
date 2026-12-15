import { useEffect, useRef, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  calculateAllCorporationsRisk,
  type AggregatedCorporationRisk,
} from '../utils/aggregatedRisk';
import type {
  RiskScoringRequest,
  RiskScoringResponse,
} from '../workers/riskScoring.worker';

/**
 * Runs the Aggregated Jurisdiction Risk scoring algorithm automatically in a background Web Worker
 * whenever the corporations dataset changes (e.g. adding or removing subsidiaries),
 * falling back seamlessly to synchronous computation if Web Workers are unavailable.
 */
export function useBackgroundRiskScoring(
  corporations: Corporation[]
): Record<string, AggregatedCorporationRisk> {
  const [riskScores, setRiskScores] = useState<Record<string, AggregatedCorporationRisk>>(() =>
    calculateAllCorporationsRisk(corporations)
  );
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (typeof Worker === 'undefined') {
      return;
    }

    let worker: Worker | null = null;
    try {
      worker = new Worker(
        new URL('../workers/riskScoring.worker.ts', import.meta.url),
        { type: 'module' }
      );
      worker.onmessage = (event: MessageEvent<RiskScoringResponse>) => {
        if (event.data.requestId === requestIdRef.current) {
          setRiskScores(event.data.scores);
        }
      };
      worker.onerror = () => {
        // Fallback safely to main-thread calculation if worker fails
        worker?.terminate();
        workerRef.current = null;
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }

    return () => {
      worker?.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const nextRequestId = requestIdRef.current + 1;
    requestIdRef.current = nextRequestId;

    if (workerRef.current) {
      const payload: RiskScoringRequest = {
        requestId: nextRequestId,
        corporations,
      };
      workerRef.current.postMessage(payload);
    } else {
      setRiskScores(calculateAllCorporationsRisk(corporations));
    }
  }, [corporations]);

  return riskScores;
}
