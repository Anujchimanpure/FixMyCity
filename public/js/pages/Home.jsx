(function (FMC) {
  const { useState, useEffect, useMemo } = React;
  const {
    CATEGORIES,
    STATUSES,
    WARDS,
    CATEGORY_ICON,
    AHILYANAGAR,
    isUrgent,
    avgFixDays,
  } = FMC.constants;
  const { useAuth, useI18n } = FMC;
  const { Link } = FMC.router;
  const { IssueCard, IssueMap, ImageModal } = FMC.components;

  const SEVERITY_RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };

  function Home() {
    const { user } = useAuth();
    const { t } = useI18n();
    const [all, setAll] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cat, setCat] = useState('');
    const [status, setStatus] = useState('');
    const [ward, setWard] = useState('');
    const [sort, setSort] = useState('votes');
    const [q, setQ] = useState('');
    const [urgentOnly, setUrgentOnly] = useState(false);
    const [focusedIssue, setFocusedIssue] = useState(null);
    const [lightbox, setLightbox] = useState(null);

    const STEPS = [
      [t('step1Title'), t('step1Desc')],
      [t('step2Title'), t('step2Desc')],
      [t('step3Title'), t('step3Desc')],
      [t('step4Title'), t('step4Desc')],
    ];

    useEffect(() => {
      FMC.api
        .listIssues({ sort: 'new' })
        .then(setAll)
        .catch(() => {})
        .finally(() => setLoading(false));
    }, []);

    const updateIssueInList = (u) =>
      setAll((list) => list.map((i) => (i._id === u._id ? { ...i, ...u } : i)));

    const shown = useMemo(() => {
      const filtered = all.filter((i) => {
        const matchCat = !cat || i.category === cat;
        const matchStatus = !status || i.status === status;
        const matchWard = !ward || i.ward === ward;
        const matchUrgent = !urgentOnly || isUrgent(i);
        const textToSearch = `${i.trackingCode || ''} ${i.title} ${i.description || ''} ${
          i.address || ''
        } ${i.ward || ''} ${i.category}`.toLowerCase();
        const matchQ = !q || textToSearch.includes(q.toLowerCase().trim());
        return matchCat && matchStatus && matchWard && matchUrgent && matchQ;
      });

      return [...filtered].sort((a, b) => {
        if (sort === 'votes') return b.upvoteCount - a.upvoteCount;
        if (sort === 'severity') {
          return (
            (SEVERITY_RANK[b.severity] || 2) - (SEVERITY_RANK[a.severity] || 2) ||
            b.upvoteCount - a.upvoteCount
          );
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    }, [all, cat, status, ward, sort, q, urgentOnly]);

    const hasActiveFilters = Boolean(cat || status || ward || q || urgentOnly);
    const clearFilters = () => {
      setCat('');
      setStatus('');
      setWard('');
      setQ('');
      setUrgentOnly(false);
    };

    const handleFocusMap = (issue) => {
      setFocusedIssue(issue);
      const mapEl = document.getElementById('map');
      if (mapEl) mapEl.scrollIntoView({ behavior: 'smooth' });
    };

    const resolved = all.filter((i) => i.status === 'Resolved').length;
    const urgent = all.filter(isUrgent).length;
    const fix = avgFixDays(all);

    const heroes = useMemo(() => {
      const map = {};
      all.forEach((i) => {
        if (i.isAnonymous) return;
        const n = i.reportedBy?.name;
        if (!n) return;
        map[n] ??= { name: n, reports: 0, fixed: 0, votes: 0 };
        map[n].reports++;
        map[n].votes += i.upvoteCount;
        if (i.status === 'Resolved') map[n].fixed++;
      });
      return Object.values(map)
        .sort((a, b) => b.reports + b.votes - (a.reports + a.votes))
        .slice(0, 4);
    }, [all]);

    return (
      <div className="space-y-10">
        {lightbox && (
          <ImageModal
            src={lightbox.src}
            title={lightbox.title}
            onClose={() => setLightbox(null)}
          />
        )}

        <section className="overflow-hidden rounded-3xl border border-line bg-[var(--nav)] text-white">
          <div className="hero-stripes h-2.5" />
          <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-5">
            <div className="min-w-0 lg:col-span-3">
              <p className="label !text-accent">{t('heroSubtitle')}</p>
              <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
                {t('heroTitle1')}
                <br />
                {t('heroTitle2')}
                <br />
                <span className="text-accent">{t('heroFixed')}</span>
              </h1>
              <p className="mt-4 max-w-xl text-base text-white/75">{t('heroDesc')}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to={user ? '/report' : '/register'}
                  className="btn btn-accent !px-6 !py-3 text-base"
                >
                  {t('reportIssue')}
                </Link>
                <a
                  href="#map"
                  className="btn !border !border-white/30 !px-6 !py-3 text-base text-white hover:bg-white/10"
                >
                  {t('browseMap')}
                </a>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 self-end lg:col-span-2">
              {[
                [t('reportedStat'), all.length],
                [t('fixedStat'), resolved],
                [t('urgentStat'), urgent],
                [t('avgDaysStat'), fix == null ? '–' : fix.toFixed(1)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white/10 p-4">
                  <dd className="font-display text-4xl font-extrabold tabular-nums">{v}</dd>
                  <dt className="mt-1 text-xs font-bold uppercase tracking-wider text-white/65">
                    {k}
                  </dt>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="map" className="scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">{t('liveIssues')}</h2>
              <p className="text-sm text-muted">{t('mapSub')}</p>
            </div>
            <div className="relative w-full max-w-xs">
              <input
                className="input pr-8"
                placeholder={t('searchPlaceholder')}
                aria-label="Search issues"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              {q && (
                <button
                  onClick={() => setQ('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink text-sm font-bold"
                  title="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setCat('')}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${
                !cat
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-line bg-surface hover:bg-soft'
              }`}
            >
              {t('all')}
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCat(cat === c ? '' : c)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${
                  cat === c
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-line bg-surface hover:bg-soft'
                }`}
              >
                {CATEGORY_ICON[c]} {t(c)}
              </button>
            ))}
            <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
            <button
              onClick={() => setUrgentOnly(!urgentOnly)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${
                urgentOnly
                  ? 'border-[var(--red)] bg-[var(--red)] text-white'
                  : 'border-line bg-surface hover:bg-soft'
              }`}
            >
              🔥 {t('urgentChip')} ({urgent})
            </button>
            <select
              className="input !w-auto !py-1.5 font-medium"
              aria-label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">{t('anyStatus')}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(s)}
                </option>
              ))}
            </select>
            <select
              className="input !w-auto !py-1.5 font-medium"
              aria-label="Ward"
              value={ward}
              onChange={(e) => setWard(e.target.value)}
            >
              <option value="">{t('anyWard')}</option>
              {WARDS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
            <select
              className="input !w-auto !py-1.5 font-medium"
              aria-label="Sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="votes">{t('mostUpvoted')}</option>
              <option value="new">{t('newest')}</option>
              <option value="severity">{t('highestSeverity')}</option>
            </select>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="btn btn-ghost !py-1.5 text-xs text-muted hover:text-ink"
              >
                {t('resetFilters')}
              </button>
            )}
          </div>

          <div className="mb-3 flex items-center justify-between text-xs text-muted">
            <span>
              {t('showingIssues')} <b>{shown.length}</b> {t('of')} <b>{all.length}</b>{' '}
              {t('issuesText')}
            </span>
            {focusedIssue && (
              <span className="font-bold text-ink">
                📍 {t('centeredOn')}: {focusedIssue.title}
              </span>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <div className="min-w-0 lg:col-span-3">
              <IssueMap
                issues={shown}
                height={540}
                center={
                  focusedIssue
                    ? [focusedIssue.location.lat, focusedIssue.location.lng]
                    : AHILYANAGAR
                }
                zoom={focusedIssue ? 16 : 13}
              />
            </div>
            <div className="max-h-[540px] min-w-0 space-y-2.5 overflow-y-auto pr-1 lg:col-span-2">
              {loading ? (
                <p className="text-muted p-4">Loading issues…</p>
              ) : shown.length === 0 ? (
                <div className="panel p-6 text-center space-y-2">
                  <p className="text-muted">{t('noIssuesMatch')}</p>
                  {hasActiveFilters && (
                    <button onClick={clearFilters} className="btn btn-ghost text-xs">
                      {t('clearFilters')}
                    </button>
                  )}
                </div>
              ) : (
                shown.map((i) => (
                  <IssueCard
                    key={i._id}
                    issue={i}
                    onChange={updateIssueInList}
                    onFocusMap={handleFocusMap}
                    onOpenImage={(src, title) => setLightbox({ src, title })}
                  />
                ))
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {[
              ['Reported', 'red'],
              ['Acknowledged', 'amber'],
              ['In Progress', 'blue'],
              ['Resolved', 'green'],
            ].map(([s, c]) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--${c})` }} />
                {t(s)}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              Pulsing pin = Urgent (5+ upvotes)
            </span>
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-2xl font-extrabold sm:text-3xl">{t('howItWorks')}</h2>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([tTitle, dDesc], i) => (
              <li key={tTitle} className="panel p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-accent font-display text-lg font-extrabold text-on-accent">
                  {i + 1}
                </span>
                <h3 className="mt-3 text-lg font-bold">{tTitle}</h3>
                <p className="mt-1 text-sm text-muted">{dDesc}</p>
              </li>
            ))}
          </ol>
        </section>

        {heroes.length > 0 && (
          <section>
            <h2 className="mb-4 text-2xl font-extrabold sm:text-3xl">{t('heroesTitle')}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {heroes.map((h, i) => (
                <div key={h.name} className="panel flex items-center gap-3 p-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary font-display text-lg font-extrabold text-on-primary">
                    {h.name[0]}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-bold">
                      {i === 0 ? '🏆 ' : ''}
                      {h.name}
                    </div>
                    <div className="text-xs text-muted">
                      {h.reports} reported · {h.fixed} fixed · {h.votes} upvotes
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <footer className="border-t border-line pt-6 pb-4 text-sm text-muted flex flex-wrap items-center justify-between gap-3">
          <div>
            <b className="font-display text-ink">{t('appName')}</b> · Ahilyanagar Civic Tech ·
            Built with React, Node.js, SQLite &amp; Browser Computer Vision.
          </div>
          <span className="text-xs text-muted">
            Persistent SQLite Database · Real-time Community Tracking
          </span>
        </footer>
      </div>
    );
  }

  FMC.pages = FMC.pages || {};
  FMC.pages.Home = Home;
})(window.FMC);
