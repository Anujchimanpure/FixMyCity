(function (FMC) {
  const { useState, useEffect, useMemo } = React;
  const {
    CATEGORIES,
    SEVERITIES,
    WARDS,
    CATEGORY_ICON,
    SEVERITY_VAR,
    distanceM,
    inferWardFromAddress,
  } = FMC.constants;
  const { AI_CUES, AI_SUGGESTIONS } = FMC.cv;
  const { useToast, useI18n } = FMC;
  const { Link, useNavigate } = FMC.router;
  const { UpvoteButton, IssueMap } = FMC.components;

  function Report() {
    const nav = useNavigate();
    const { showToast } = useToast();
    const { t, lang } = useI18n();
    const [form, setForm] = useState({
      title: '',
      description: '',
      category: '',
      severity: 'Medium',
      ward: '',
      address: '',
      isAnonymous: false,
    });
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [ai, setAi] = useState(null);
    const [aiBusy, setAiBusy] = useState(false);
    const [pos, setPos] = useState(null);
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const [gpsBusy, setGpsBusy] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [all, setAll] = useState([]);

    useEffect(() => {
      FMC.api.listIssues({}).then(setAll).catch(() => {});
    }, []);

    const pick = async (f) => {
      if (!f) return;
      setFile(f);
      setPreview(URL.createObjectURL(f));
      setAi(null);
      setAiBusy(true);
      try {
        const r = await FMC.api.classify(f);
        setAi(r);
        if (!r.fallback) {
          setForm((s) => ({ ...s, category: r.category }));
        }
      } catch {
        setAi({ fallback: true, category: 'Other', confidence: 0 });
      } finally {
        setAiBusy(false);
      }
    };

    const clearPhoto = () => {
      setFile(null);
      setPreview(null);
      setAi(null);
    };

    const lookupAddress = async (lat, lng) => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
          { headers: { 'User-Agent': 'FixMyCity-Ahilyanagar/2.0' } }
        );
        if (res.ok) {
          const data = await res.json();
          const a = data.address;
          const parts = [
            a?.road || a?.pedestrian || a?.suburb || a?.neighbourhood,
            a?.suburb || a?.city_district,
            a?.city || a?.town,
          ].filter(Boolean);
          const detected =
            parts.join(', ') || data.display_name?.split(',').slice(0, 3).join(', ');
          if (detected) {
            const inferredWard = inferWardFromAddress(detected);
            setForm((f) => ({
              ...f,
              address: f.address || detected,
              ward: f.ward || inferredWard,
            }));
            showToast(`Address detected: ${detected}`, 'info');
          }
        }
      } catch {}
    };

    const onMapPick = (latlng) => {
      setPos(latlng);
      setErr('');
      lookupAddress(latlng.lat, latlng.lng);
    };

    const gps = () => {
      if (!navigator.geolocation) {
        return setErr('Geolocation is not supported by your browser.');
      }
      setGpsBusy(true);
      navigator.geolocation.getCurrentPosition(
        (p) => {
          const coords = { lat: p.coords.latitude, lng: p.coords.longitude };
          setPos(coords);
          setGpsBusy(false);
          showToast('Location captured from GPS', 'info');
          lookupAddress(coords.lat, coords.lng);
        },
        () => {
          setGpsBusy(false);
          setErr('Could not read GPS location. Click the map to drop a pin instead.');
        },
        { timeout: 8000 }
      );
    };

    const nearby = useMemo(() => {
      if (!pos || !form.category) return [];
      return all
        .filter(
          (i) =>
            i.status !== 'Resolved' &&
            i.category === form.category &&
            distanceM(pos, i.location) <= 250
        )
        .map((i) => ({ ...i, dist: Math.round(distanceM(pos, i.location)) }));
    }, [pos, form.category, all]);

    const updateNearbyItem = (u) =>
      setAll((l) => l.map((i) => (i._id === u._id ? { ...i, ...u } : i)));

    const submit = async (e) => {
      e.preventDefault();
      setErr('');
      if (!pos) return setErr('Set a location first: use GPS or click the map.');
      setBusy(true);
      try {
        const issue = await FMC.api.createIssue(
          {
            ...form,
            category: form.category || undefined,
            lat: pos.lat,
            lng: pos.lng,
            ai: ai || undefined,
          },
          file
        );
        showToast(`Issue ${issue.trackingCode} reported successfully!`, 'success');
        nav(`/issue/${issue._id}`);
      } catch (x) {
        setErr(x.message);
        setBusy(false);
      }
    };

    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

    return (
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <h1 className="text-3xl font-extrabold">{t('reportIssue')}</h1>

          <div className="panel space-y-3 p-5">
            <div className="flex items-center justify-between">
              <label className="label" htmlFor="photo">
                {t('photoStep')}
              </label>
              {preview && (
                <button
                  type="button"
                  onClick={clearPhoto}
                  className="text-xs font-bold text-[var(--red)] hover:underline"
                >
                  {t('removePhoto')}
                </button>
              )}
            </div>

            <label
              htmlFor="photo"
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                pick(e.dataTransfer.files[0]);
              }}
              className={`flex min-h-[9.5rem] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border-2 border-dashed p-4 text-center text-sm transition ${
                dragOver
                  ? 'border-accent bg-accent/10'
                  : 'border-line bg-soft hover:border-ink'
              }`}
            >
              {preview ? (
                <img
                  src={preview}
                  alt="Selected issue"
                  className="max-h-60 w-full object-cover rounded-lg"
                />
              ) : (
                <>
                  <span className="text-3xl">📸</span>
                  <b className="text-ink">{t('dropPhoto')}</b>
                  <span className="text-muted text-xs">{t('photoHint')}</span>
                </>
              )}
            </label>
            <input
              id="photo"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => pick(e.target.files[0])}
            />

            {aiBusy && (
              <div className="rounded-xl border border-line bg-soft/80 p-3 text-sm space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-ink">
                  <span className="flex items-center gap-2">
                    <span className="inline-block animate-spin">⚡</span> {t('cvScanning')}
                  </span>
                  <span className="font-mono text-muted">CV 120x120</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/60">
                  <div className="h-full w-2/3 animate-pulse rounded-full bg-accent" />
                </div>
              </div>
            )}

            {ai && (
              <div className="rounded-xl border border-line bg-surface p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary text-base">
                      🤖
                    </span>
                    <div>
                      <span className="font-display font-bold text-sm text-ink">
                        {t('cvTitle')}
                      </span>
                      <div className="text-[11px] text-muted">{t('cvModelType')}</div>
                    </div>
                  </div>
                  <span
                    className="chip"
                    style={{
                      '--c':
                        ai.confidence >= 0.7
                          ? 'var(--green)'
                          : ai.confidence >= 0.4
                          ? 'var(--amber)'
                          : 'var(--muted)',
                    }}
                  >
                    {Math.round(ai.confidence * 100)}% {t('aiConfidence')}
                  </span>
                </div>

                <div className="rounded-lg bg-soft/70 p-2.5 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1">
                    <span>🔍</span> {t('cvDetected')}
                  </div>
                  {(AI_CUES[ai.category]?.[lang] || AI_CUES[ai.category]?.en || []).map(
                    (cue, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-xs text-ink">
                        <span className="text-[var(--green)] font-bold">✓</span>
                        <span>{cue}</span>
                      </div>
                    )
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center justify-between">
                    <span>{t('cvProbabilities')}</span>
                    <span className="font-normal normal-case text-muted text-[10px]">
                      {t('tapToSwitch')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {['Pothole', 'Garbage', 'Streetlight', 'Water Leakage'].map((cat) => {
                      const prob = ai.probs?.[cat] || 0;
                      const isSelected = form.category === cat;
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => setForm((s) => ({ ...s, category: cat }))}
                          className={`flex flex-col items-start rounded-lg border p-2 text-left transition ${
                            isSelected
                              ? 'border-primary bg-primary/10 ring-1 ring-primary'
                              : 'border-line bg-surface hover:bg-soft'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between text-xs font-bold">
                            <span className="truncate">
                              {CATEGORY_ICON[cat]} {t(cat)}
                            </span>
                            <span className="font-mono text-[11px] text-muted">
                              {Math.round(prob * 100)}%
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-soft">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.round(prob * 100)}%`,
                                backgroundColor: isSelected ? 'var(--primary)' : 'var(--muted)',
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const selectedCat = form.category || ai.category;
                      const sugg =
                        AI_SUGGESTIONS[selectedCat]?.[lang] || AI_SUGGESTIONS[selectedCat]?.en;
                      if (sugg) {
                        setForm((s) => ({
                          ...s,
                          title: sugg.title,
                          description: sugg.desc,
                        }));
                        showToast(t('autoFillDone'), 'success');
                      }
                    }}
                    className="btn btn-ghost w-full !py-2 !text-xs font-bold border-dashed border-primary/40 hover:border-primary hover:bg-primary/5 text-primary flex items-center justify-center gap-1.5"
                  >
                    {t('autoFillBtn')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="panel space-y-3 p-5">
            <span className="label">{t('detailsStep')}</span>
            <input
              className="input font-medium"
              aria-label="Title"
              placeholder={t('titlePlaceholder')}
              value={form.title}
              onChange={set('title')}
              required
            />
            <textarea
              className="input"
              aria-label="Description"
              rows={3}
              placeholder={t('descPlaceholder')}
              value={form.description}
              onChange={set('description')}
            />
            <div>
              <div className="label mb-2">Category</div>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category">
                {CATEGORIES.map((c) => (
                  <button
                    type="button"
                    key={c}
                    role="radio"
                    aria-checked={form.category === c}
                    onClick={() => setForm({ ...form, category: c })}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${
                      form.category === c
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-line bg-surface hover:bg-soft'
                    }`}
                  >
                    {CATEGORY_ICON[c]} {t(c)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="label mb-1.5">{t('severityLabel')}</div>
                <div className="flex flex-wrap gap-1.5">
                  {SEVERITIES.map((sev) => (
                    <button
                      type="button"
                      key={sev}
                      onClick={() => setForm({ ...form, severity: sev })}
                      className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                        form.severity === sev
                          ? 'border-ink bg-ink text-surface'
                          : 'border-line bg-surface hover:bg-soft'
                      }`}
                      style={
                        form.severity === sev
                          ? { backgroundColor: SEVERITY_VAR[sev], borderColor: SEVERITY_VAR[sev], color: 'var(--surface)' }
                          : undefined
                      }
                    >
                      {t(sev)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label block mb-1.5" htmlFor="ward-select">
                  {t('wardLabel')}
                </label>
                <select
                  id="ward-select"
                  className="input !py-2 text-sm"
                  value={form.ward}
                  onChange={set('ward')}
                >
                  <option value="">{t('selectWard')}</option>
                  {WARDS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              className="input"
              aria-label="Landmark"
              placeholder={t('landmarkPlaceholder')}
              value={form.address}
              onChange={set('address')}
            />

            <label className="flex items-center gap-3 rounded-xl border border-line bg-soft/40 p-3.5 cursor-pointer hover:bg-soft transition">
              <input
                type="checkbox"
                checked={form.isAnonymous}
                onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
                className="h-4 w-4 rounded border-line text-primary focus:ring-accent accent-[var(--accent)] cursor-pointer"
              />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-ink flex items-center gap-1.5">
                  <span>🕵️</span> {t('anonymousCheckbox')}
                </div>
                <div className="text-xs text-muted mt-0.5">{t('anonymousSub')}</div>
              </div>
            </label>
          </div>
        </div>

        <div className="min-w-0 space-y-4 lg:pt-12">
          <div className="panel space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="label">{t('locationStep')}</span>
              <button
                type="button"
                className="btn btn-ghost !py-1.5 text-xs font-bold"
                onClick={gps}
                disabled={gpsBusy}
              >
                {gpsBusy ? `📡 ${t('locating')}` : `📡 ${t('useGps')}`}
              </button>
            </div>
            <IssueMap
              height={340}
              onPick={onMapPick}
              picked={pos}
              issues={all.filter((i) => i.status !== 'Resolved')}
            />
            <p className="text-xs text-muted flex items-center justify-between">
              <span>
                {pos
                  ? `📍 Coordinates: ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`
                  : 'Click on the map or tap GPS to mark exact spot.'}
              </span>
            </p>
          </div>

          {nearby.length > 0 && (
            <div className="rounded-2xl border-2 border-accent bg-surface p-4" role="status">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <span>⚠️</span> {t('alreadyReportedNearby')} ({nearby.length})
              </h2>
              <p className="mb-3 text-sm text-muted">{t('upvoteInstead')}</p>
              <div className="space-y-2">
                {nearby.map((i) => (
                  <div key={i._id} className="flex items-center gap-3 rounded-xl bg-soft p-2.5">
                    <UpvoteButton issue={i} onChange={updateNearbyItem} />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/issue/${i._id}`}
                        className="block font-bold hover:underline truncate"
                      >
                        {i.title}
                      </Link>
                      <span className="text-xs text-muted">
                        {i.dist} m away · {t(i.status)} · {CATEGORY_ICON[i.category]} {t(i.category)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {err && (
            <p className="text-sm font-medium text-[var(--red)]" role="alert">
              {err}
            </p>
          )}
          <button className="btn btn-primary w-full !py-3.5 text-base shadow" disabled={busy}>
            {busy
              ? t('submitting')
              : nearby.length
              ? t('differentSubmitAnyway')
              : t('submitReport')}
          </button>
        </div>
      </form>
    );
  }

  FMC.pages = FMC.pages || {};
  FMC.pages.Report = Report;
})(window.FMC);
