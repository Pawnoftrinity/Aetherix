import { useCallback, useEffect, useState, type ReactNode } from 'react';

const ICONS: Record<string, ReactNode> = {
  home: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
  charts: <path d="M4 19V5M4 15l5-5 4 3 7-8" />,
  ideas: <path d="M12 3l2.2 5.3 5.6.5-4.3 3.7 1.3 5.5L12 15l-4.8 3 1.3-5.5L4.2 8.8l5.6-.5z" />,
  watch: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  journal: <><path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z" /><path d="M9 8h6M9 12h6" /></>,
  risk: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
};

const Icon = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

const TABS = [
  { id: 'home', label: 'Home', next: 'Your account, risk budget and status.' },
  { id: 'charts', label: 'Charts', next: 'Chart, scanner and trends.' },
  { id: 'ideas', label: 'Ideas', next: 'Trade ideas and bot findings.' },
  { id: 'watch', label: 'Watch', next: 'Your radar, watchlists and positions.' },
  { id: 'journal', label: 'Journal', next: 'Trades, recap and scorecard.' },
  { id: 'risk', label: 'Risk', next: 'Rules, limits, checks and the kill switch.' },
] as const;

type TabId = (typeof TABS)[number]['id'];
type Theme = 'light' | 'dark';

type Status =
  | { kind: 'loading' }
  | { kind: 'ok'; email: string; database: 'ok' | 'error' }
  | { kind: 'error'; message: string };

const tabFromHash = (): TabId => TABS.find((t) => `#${t.id}` === location.hash)?.id ?? 'home';

function savedTheme(): Theme | null {
  try {
    const t = localStorage.getItem('aetherix.theme');
    return t === 'light' || t === 'dark' ? t : null;
  } catch {
    return null;
  }
}

function useTheme() {
  const [choice, setChoice] = useState<Theme | null>(savedTheme);
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const theme: Theme = choice ?? (systemDark ? 'dark' : 'light');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setChoice(next);
    try {
      localStorage.setItem('aetherix.theme', next);
    } catch {
      /* private window: the choice lasts until reload */
    }
  };

  return { theme, toggle };
}

function useStatus() {
  const [status, setStatus] = useState<Status>({ kind: 'loading' });

  const load = useCallback(async () => {
    setStatus({ kind: 'loading' });
    try {
      const res = await fetch('/api/me', { headers: { Accept: 'application/json' }, redirect: 'manual' });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setStatus({ kind: 'ok', email: body.email, database: body.database });
    } catch (err) {
      // A redirect to the Access login page also lands here.
      const message = err instanceof Error && !(err instanceof SyntaxError) && !(err instanceof TypeError) && err.message;
      setStatus({ kind: 'error', message: message || 'Could not reach the server. Reload to sign in again.' });
    }
  }, []);

  useEffect(() => void load(), [load]);
  return status;
}

function StatusCard({ status }: { status: Status }) {
  const good = status.kind === 'ok' && status.database === 'ok';
  return (
    <div className="status" role="status">
      <span className={`dot ${status.kind === 'loading' ? 'wait' : good ? '' : 'bad'}`} aria-hidden="true" />
      <span className="msg">
        {status.kind === 'loading' && 'Checking your sign-in…'}
        {status.kind === 'ok' && (
          <>
            Signed in as <b>{status.email}</b>
            <br />
            {good ? 'Database OK' : 'Database not reachable. Check the deploy log.'}
          </>
        )}
        {status.kind === 'error' && status.message}
      </span>
      {status.kind === 'error' && (
        <button className="btn" type="button" onClick={() => location.reload()}>
          Reload
        </button>
      )}
    </div>
  );
}

export function App() {
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const { theme, toggle } = useTheme();
  const status = useStatus();
  const art = theme === 'dark' ? 'd' : 'l';
  const current = TABS.find((t) => t.id === tab)!;

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  const go = (id: TabId) => {
    setTab(id);
    history.replaceState(null, '', `#${id}`);
  };

  return (
    <div className="shell">
      <div className="main">
        <header>
          <div className="brand">
            <span className="badge" aria-hidden="true">
              <img src={`/brand/${art}_head.webp`} alt="" />
            </span>
            <span className="wm">
              <img src={`/brand/${art}_word.webp`} alt="Aetherix" />
              <small>TRADING AI</small>
            </span>
          </div>
          <button className="iconbtn" type="button" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
        </header>

        <main className="view" role="tabpanel" aria-label={current.label}>
          <section className="glass panel">
            <h1>{current.label}</h1>
            <p className="sub">{current.next}</p>
            <p className="sub">This screen arrives in the next milestone.</p>
          </section>
          {(tab === 'home' || status.kind === 'error') && (
            <section className="glass panel">
              <StatusCard status={status} />
            </section>
          )}
        </main>
      </div>

      <nav className="nav glass" role="tablist" aria-label="Screens">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} onClick={() => go(t.id)}>
            <Icon name={t.id} />
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
