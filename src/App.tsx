import { useEffect, useMemo, useState } from 'react';
import { INITIAL_CORPORATIONS } from './data/corporations.ts';
import { SOUTH_AFRICA_CORPORATIONS } from './data/southAfricaCorporations.ts';
import { screenCorporationSanctions } from './utils/sanctionsScreening.ts';
import { trackCookielessEvent } from './utils/pcAnalytics.ts';

type ThemeMode = 'light' | 'dark' | 'contrast';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [calmMode, setCalmMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('pycentric_calm_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [scope, setScope] = useState<'sa' | 'all'>('sa');
  const [query, setQuery] = useState('');

  const universe = useMemo(() => {
    const combined = [...SOUTH_AFRICA_CORPORATIONS, ...INITIAL_CORPORATIONS];
    const seen = new Set<string>();
    return combined.filter((c) => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return universe.filter((c) => {
      if (scope === 'sa' && c.country !== 'South Africa' && c.exchange !== 'JSE') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.ticker.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q)
      );
    });
  }, [universe, scope, query]);

  const [selectedId, setSelectedId] = useState<string>(SOUTH_AFRICA_CORPORATIONS[0]?.id ?? INITIAL_CORPORATIONS[0]?.id ?? '');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.calm = calmMode ? 'true' : 'false';
    try {
      window.localStorage.setItem('pycentric_calm_mode', String(calmMode));
    } catch {
      // ignore storage errors
    }
  }, [calmMode]);

  const activeCorp = useMemo(
    () => universe.find((c) => c.id === selectedId) ?? filtered[0] ?? universe[0],
    [universe, filtered, selectedId],
  );

  const sanctions = useMemo(
    () => (activeCorp ? screenCorporationSanctions(activeCorp) : null),
    [activeCorp],
  );

  return (
    <>
      <header className="co-header">
        <div className="co-header-inner">
          <div className="co-brand">
            <div className="co-logo" aria-hidden="true">CO</div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.25rem' }}>Consortia Intelligence</h1>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>
                JSE &amp; Global Ownership Graphs, Board Interlocks &amp; Sanctions Screening
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <select
              aria-label="Jurisdiction scope"
              className="co-select"
              value={scope}
              onChange={(e) => setScope(e.target.value as 'sa' | 'all')}
            >
              <option value="sa">South Africa / JSE Focus</option>
              <option value="all">Full Global + JSE Directory</option>
            </select>
            <select
              aria-label="Theme mode"
              className="co-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
            >
              <option value="light">Light Theme</option>
              <option value="dark">Dark Theme</option>
              <option value="contrast">High-Glare Contrast</option>
            </select>
            <button
              type="button"
              className="co-select"
              style={{ cursor: 'pointer', fontWeight: 600 }}
              onClick={() => setCalmMode((prev) => !prev)}
              aria-pressed={calmMode}
            >
              {calmMode ? 'Calm: On' : 'Calm'}
            </button>
          </div>
        </div>
      </header>

      <main className="co-main">
        {activeCorp && sanctions && (
          <section className="co-kpis" aria-label="Selected corporation overview">
            <div className="card">
              <div className="kpi-label">Selected Issuer</div>
              <div className="kpi-val">{activeCorp.shortName}</div>
              <div className="kpi-sub">{activeCorp.exchange}: {activeCorp.ticker} | {activeCorp.sector}</div>
            </div>
            <div className="card">
              <div className="kpi-label">Annual Revenue</div>
              <div className="kpi-val">{activeCorp.annualRevenue}</div>
              <div className="kpi-sub">Headcount: {activeCorp.employees} | Founded {activeCorp.founded}</div>
            </div>
            <div className="card">
              <div className="kpi-label">Ownership Graph Size</div>
              <div className="kpi-val">{activeCorp.entities.length} Entities</div>
              <div className="kpi-sub">{activeCorp.edges.length} governance and equity links</div>
            </div>
            <div className="card">
              <div className="kpi-label">Sanctions &amp; Watchlist Audit</div>
              <div className="kpi-val">
                {sanctions.flaggedEntities.length === 0 ? (
                  <span className="co-clear">CLEAR</span>
                ) : (
                  <span className="co-flag">{sanctions.flaggedEntities.length} Flagged</span>
                )}
              </div>
              <div className="kpi-sub">Deterministic local screening (zero external calls)</div>
            </div>
          </section>
        )}

        <section className="co-grid">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Corporate Directory ({filtered.length})</h2>
            <input
              type="search"
              className="co-select"
              style={{ width: '100%', marginBottom: '0.75rem' }}
              placeholder="Search ticker, corporation, or sector..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search corporations"
            />
            <div className="co-list">
              {filtered.map((corp) => (
                <button
                  key={corp.id}
                  type="button"
                  className="co-corp-btn"
                  aria-pressed={activeCorp?.id === corp.id}
                  onClick={() => {
                    setSelectedId(corp.id);
                    trackCookielessEvent('consortia', 'select_corporation');
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <strong>{corp.name}</strong>
                    <span className="co-badge">{corp.exchange}:{corp.ticker}</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: '0.2rem' }}>
                    {corp.sector} | {corp.headquarters} | {corp.annualRevenue}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {activeCorp && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{activeCorp.name} - Entity &amp; Governance Graph</h2>
              <p style={{ color: 'var(--muted)', marginTop: 0 }}>{activeCorp.description}</p>
              <table className="co-table">
                <thead>
                  <tr>
                    <th>Entity / Executive</th>
                    <th>Type</th>
                    <th>Role / Jurisdiction</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCorp.entities.slice(0, 14).map((ent) => (
                    <tr key={ent.id}>
                      <td><strong>{ent.name}</strong></td>
                      <td><span className="co-badge">{ent.type}</span></td>
                      <td>{ent.roleOrSector} ({ent.jurisdiction})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
