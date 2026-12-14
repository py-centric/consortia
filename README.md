# intelligence/consortia

- **Source Archive:** `tmp/consortia(1).zip` (`sha256: 4782bf78082d`)
- **Prior Provenance:** Upgraded in-place from `consortia.zip` (extracted `2026-12-01`) on `2026-12-06`
- **License Posture:** `osi-permissive` (`MIT`)
- **Recommended Layer:** `L2`
- **Disposition:** `consolidate` (`L2_domain_engines/pc_corp_intel`, `L2_domain_engines/pc_fintech_rails`, `L3_ventures/pc_talent_match`, `L3_ventures/sentient_wealth`, `L3_ventures/khoro`)
- **Status:** `graduated`
- **Primary Graduation Target:** `pc_fintech_rails/web_portal/src/graduated/consortia`
- **Secondary Graduation Target:** `pc_talent_match/ui/src/graduated/consortia`

## Summary

Pure, zero-dependency TypeScript corporate ownership graph, board interlock matrix, conflict-of-interest auditor, debt sustainability ladder, tax nexus profiler, sanctions screening, King IV and ESG governance maturity, M&A synergy and strategic merger simulator, regulatory compliance sandbox, and JSE South African corporate intelligence engine.

## Extracted Inventory (103 files total: 100 `src/` files + `index.ts` + `README.md` + `stash_manifest.toml`)

- **Types (`src/types/`, 1 file):** `corporate.ts` (includes canonical `CurrencyCode`, `MinorUnitsCents`, `MonetaryAmount`)
- **Ports (`src/ports/`, 1 file):** `corporateIntelligenceAiPort.ts` (provider-agnostic hexagonal port replacing `server.ts` Gemini/GenAI SDK calls)
- **Datasets (`src/data/`, 9 files):** `corporations.ts`, `globalPeerCorporations.ts`, `investmentFirms.ts`, `maTransactions.ts`, `products.ts`, `southAfricaCorporations.ts`, `southAfricaProducts.ts`, `southAfricaTimelines.ts`, `timelines.ts`
- **Workers (`src/workers/`, 1 file):** `riskScoring.worker.ts`
- **Pure Domain Utils (`src/utils/`, 58 pure modules + 1 optional browser PDF adapter):**
  - Core & Graph: `aggregatedRisk.ts`, `corporationStats.ts`, `entityConnectivity.ts`, `entityQuickCompare.ts`, `entityStakeholderSankey.ts`, `entityStyles.ts`, `graphColoring.ts`, `graphLayout.ts`, `graphQueries.ts`, `nestedStructure.ts`, `pinnedWatchlist.ts`, `sectorClustering.ts`, `subsidiaryGeoHeatmap.ts`
  - Governance, ESG & Conflict: `boardSentimentAnalysis.ts`, `conflictOfInterestAuditor.ts`, `esgPerformance.ts`, `executiveTurnover.ts`, `governanceBenchmark.ts`, `governanceCalendar.ts`, `governanceMaturity.ts`, `governanceSentiment.ts`, `impactSimulation.ts`, `interlockMatrix.ts`, `opinionPolls.ts`, `politicalViewsMapping.ts`, `stakeholderBubbleHeatmap.ts`, `stakeholderGovHeatmap.ts`, `stakeholderInfluence.ts`
  - Financial & Monetary (`[INV-ZAR-CENTS]` `bigint` minor units): `moneyMinorUnits.ts`, `debtSustainability.ts`, `executivePayPerformance.ts`, `financialLeverage.ts`, `maSynergy.ts`, `marketLandscape.ts`, `portfolioComparison.ts`, `productPortfolioMetrics.ts`, `regulatoryComplianceSandbox.ts`, `sectorPerformanceTrend.ts`, `strategicMergerSimulator.ts`, `supplyChainFlow.ts`, `taxNexus.ts`
  - Compliance, Filings, Grounding & Reporting: `complianceAlertsStream.ts`, `complianceFeed.ts`, `complianceScorecard.ts`, `directoryExport.ts`, `entityLogoGenerator.ts`, `entityReport.ts`, `geospatialHeatmap.ts`, `newsTicker.ts`, `projectedRiskTrend.ts`, `regulatoryCompliance.ts`, `regulatoryFilingTimeline.ts`, `riskNotifications.ts`, `sanctionsScreening.ts`, `sectorBenchmarkComparison.ts`, `strategicAiInsights.ts`, `timelineQueries.ts`, `voiceCommandMatcher.ts`
  - Optional Browser Adapter (excluded from `index.ts`): `entityReportPdf.ts` (uses lazy dynamic `import('jspdf')`)
- **Unit Test Suites (`src/utils/*.test.ts`, 29 files, 125 tests):**
  - `aggregatedRisk.test.ts`, `boardSentimentAndFilingTimeline.test.ts`, `complianceAndPortfolio.test.ts`, `complianceFeedAndMa.test.ts`, `directoryAndLeverage.test.ts`, `entityLogoAndComplianceAlerts.test.ts`, `entityReport.test.ts`, `executiveAndSupplyChain.test.ts`, `geospatialHeatmap.test.ts`, `governanceAndHeatmap.test.ts`, `governanceConflictAndBubble.test.ts`, `graphLogic.test.ts`, `impactAndConnectivity.test.ts`, `interlockMatrix.test.ts`, `nestedStructure.test.ts`, `payAndSandbox.test.ts`, `pdfAndSubGeoHeatmap.test.ts`, `productPortfolioMetrics.test.ts`, `projectedRiskTrend.test.ts`, `scorecardAndDebt.test.ts`, `sectorBenchmarkAndStrategicInsights.test.ts`, `sectorClusteringAndCompare.test.ts`, `sentimentAndPolls.test.ts`, `stakeholderInfluence.test.ts`, `supplyChainAndGovernanceBenchmark.test.ts`, `synergyAndLandscape.test.ts`, `taxAndCalendar.test.ts`, `timelineQueries.test.ts`, `voicePinningAndTicker.test.ts`

## Verification

Run the zero-dependency native Node unit test suite (Node v26+):

```bash
node --experimental-strip-types --test stash/intelligence/consortia/src/utils/*.test.ts
```

Verify zero-dependency barrel import:

```bash
node --experimental-strip-types -e "import('./stash/intelligence/consortia/index.ts').then(m => console.log('exports:', Object.keys(m).length))"
```

## Constitutional Compliance

- `[INV-TYPOGRAPHY]`: Zero Unicode em-dashes (`U+2014`) or en-dashes (`U+2013`) across all `.ts`, `.toml`, and `.md` files.
- `[INV-ZAR-CENTS]`: Monetary DTOs and calculations (`executivePayPerformance.ts`, `debtSustainability.ts`, `maSynergy.ts`, `strategicMergerSimulator.ts`, `portfolioComparison.ts`, `regulatoryComplianceSandbox.ts`, `entityStakeholderSankey.ts`, `productPortfolioMetrics.ts`, `marketLandscape.ts`, `sectorPerformanceTrend.ts`) operate on integer minor-unit `bigint` cents via `src/utils/moneyMinorUnits.ts`.
- **Sovereign AI Ports**: Zero vendor GenAI SDK imports, zero external GenAI REST URLs, and zero vendor model slugs; AI capabilities are abstracted behind `CorporateIntelligenceAiPort` in `src/ports/corporateIntelligenceAiPort.ts`.
- **Erasable ESM TypeScript**: Explicit `.ts` relative extensions, `import type` on all type-only imports, zero `enum`, zero parameter properties. Pure runtime barrel (`index.ts`) has zero external npm dependencies (chord and circle-pack layouts implemented in pure TypeScript).
