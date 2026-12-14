// Pure domain barrel for Consortia corporate ownership, interlocks, risk, and governance engine.
// Note: src/utils/entityReportPdf.ts (optional jsPDF browser adapter) and src/workers/riskScoring.worker.ts
// are intentionally excluded from this pure runtime barrel so it remains zero-dependency in Node and browser runtimes.

// Canonical domain types ([INV-ZAR-CENTS] minor-unit money types included)
export * from './src/types/corporate.ts';

// Provider-agnostic hexagonal AI port interface
export * from './src/ports/corporateIntelligenceAiPort.ts';

// Seed corporate, peer, investment firm, M&A, product, and timeline datasets (global + JSE South Africa)
export * from './src/data/corporations.ts';
export * from './src/data/globalPeerCorporations.ts';
export * from './src/data/investmentFirms.ts';
export * from './src/data/maTransactions.ts';
export * from './src/data/products.ts';
export * from './src/data/southAfricaCorporations.ts';
export * from './src/data/southAfricaProducts.ts';
export * from './src/data/southAfricaTimelines.ts';
export * from './src/data/timelines.ts';

// Pure graph, risk, interlock, governance, compliance, financial, and analytics utilities
export * from './src/utils/aggregatedRisk.ts';
export * from './src/utils/boardSentimentAnalysis.ts';
export * from './src/utils/complianceAlertsStream.ts';
export * from './src/utils/complianceFeed.ts';
export * from './src/utils/complianceScorecard.ts';
export * from './src/utils/conflictOfInterestAuditor.ts';
export * from './src/utils/corporationStats.ts';
export * from './src/utils/debtSustainability.ts';
export * from './src/utils/directoryExport.ts';
export * from './src/utils/entityConnectivity.ts';
export * from './src/utils/entityLogoGenerator.ts';
export * from './src/utils/entityQuickCompare.ts';
export * from './src/utils/entityReport.ts';
export * from './src/utils/entityStakeholderSankey.ts';
export * from './src/utils/entityStyles.ts';
export * from './src/utils/esgPerformance.ts';
export * from './src/utils/executivePayPerformance.ts';
export * from './src/utils/executiveTurnover.ts';
export * from './src/utils/financialLeverage.ts';
export * from './src/utils/geospatialHeatmap.ts';
export * from './src/utils/governanceBenchmark.ts';
export * from './src/utils/governanceCalendar.ts';
export * from './src/utils/governanceMaturity.ts';
export * from './src/utils/governanceSentiment.ts';
export * from './src/utils/graphColoring.ts';
export * from './src/utils/graphLayout.ts';
export * from './src/utils/graphQueries.ts';
export * from './src/utils/impactSimulation.ts';
export * from './src/utils/interlockMatrix.ts';
export * from './src/utils/maSynergy.ts';
export * from './src/utils/marketLandscape.ts';
export * from './src/utils/moneyMinorUnits.ts';
export * from './src/utils/nestedStructure.ts';
export * from './src/utils/newsTicker.ts';
export * from './src/utils/opinionPolls.ts';
export * from './src/utils/pinnedWatchlist.ts';
export * from './src/utils/politicalViewsMapping.ts';
export * from './src/utils/portfolioComparison.ts';
export * from './src/utils/productPortfolioMetrics.ts';
export * from './src/utils/projectedRiskTrend.ts';
export * from './src/utils/regulatoryCompliance.ts';
export * from './src/utils/regulatoryComplianceSandbox.ts';
export * from './src/utils/regulatoryFilingTimeline.ts';
export * from './src/utils/riskNotifications.ts';
export * from './src/utils/sanctionsScreening.ts';
export * from './src/utils/sectorBenchmarkComparison.ts';
export * from './src/utils/sectorClustering.ts';
export * from './src/utils/sectorPerformanceTrend.ts';
export * from './src/utils/stakeholderBubbleHeatmap.ts';
export * from './src/utils/stakeholderGovHeatmap.ts';
export * from './src/utils/stakeholderInfluence.ts';
export * from './src/utils/strategicAiInsights.ts';
export * from './src/utils/strategicMergerSimulator.ts';
export * from './src/utils/subsidiaryGeoHeatmap.ts';
export * from './src/utils/supplyChainFlow.ts';
export * from './src/utils/taxNexus.ts';
export * from './src/utils/timelineQueries.ts';
export * from './src/utils/voiceCommandMatcher.ts';
