(function (FMC) {
  const { useState, useEffect } = React;
  const {
    CATEGORIES,
    STATUSES,
    SEVERITIES,
    WARDS,
    CATEGORY_ICON,
    timeAgo,
  } = FMC.constants;
  const { AI_CUES } = FMC.cv;
  const { useAuth, useToast, useI18n } = FMC;
  const { Link, useNavigate, useParams } = FMC.router;
  const {
    StatusChip,
    UrgentChip,
    SeverityChip,
    UpvoteButton,
    ImageModal,
    IssueMap,
  } = FMC.components;

  function IssueDetail() {
    const { id } = useParams();
    const { user } = useAuth();
    const { showToast } = useToast();
    const { t, lang } = useI18n();
    const nav = useNavigate();

    const [issue, setIssue] = useState(null);
    const [err, setErr] = useState('');
    const [text, setText] = useState('');
    const [copied, setCopied] = useState(false);
    const [lightbox, setLightbox] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [editing, setEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [savingEdit, setSavingEdit] = useState(false);

    useEffect(() => {
      FMC.api
        .getIssue(id)
        .then((data) => {
          setIssue(data);
          setEditForm({
            title: data.title,
            description: data.description || '',
            category: data.category,
            severity: data.severity || 'Medium',
            ward: data.ward || '',
            address: data.address || '',
          });
        })
        .catch((e) => setErr(e.message));
    }, [id]);

    if (err) return <p className="panel p-6 font-medium text-[var(--red)]">{err}</p>;
    if (!issue) return <p className="text-muted p-8 text-center">Loading issue details…</p>;

    const reached = STATUSES.indexOf(issue.status);
    const reporterDisplay = issue.isAnonymous
      ? t('anonymousCitizen')
      : issue.reportedBy?.name || t('citizen');

    const canModify =
      user && (user.role === 'admin' || (issue.isOwner && issue.status === 'Reported'));

    const share = async () => {
      const url = location.href;
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        showToast('Link copied to clipboard!', 'info');
        setTimeout(() => setCopied(false), 2500);
      } catch {
        window.prompt?.('Copy this link', url);
      }
    };

    const printDossier = () => window.print();

    const post = async (e) => {
      e.preventDefault();
      if (!text.trim()) return;
      try {
        const c = await FMC.api.addComment(issue._id, text);
        setIssue({ ...issue, comments: [...(issue.comments || []), c] });
        setText('');
        showToast('Comment added to discussion', 'success');
      } catch (ex) {
        showToast(ex.message, 'error');
      }
    };

    const saveEdit = async (e) => {
      e.preventDefault();
      setSavingEdit(true);
      try {
        const updated = await FMC.api.updateIssue(issue._id, editForm);
        setIssue(updated);
        setEditing(false);
        showToast('Issue report updated', 'success');
      } catch (ex) {
        showToast(ex.message, 'error');
      } finally {
        setSavingEdit(false);
      }
    };

    const handleDelete = async () => {
      if (
        !window.confirm(
          'Are you sure you want to delete this issue report? This cannot be undone.'
        )
      ) {
        return;
      }
      setDeleting(true);
      try {
        await FMC.api.deleteIssue(issue._id);
        showToast('Issue deleted', 'info');
        nav('/');
      } catch (e) {
        showToast(e.message, 'error');
        setDeleting(false);
      }
    };

    return (
      <div className="grid gap-5 lg:grid-cols-5">
        {lightbox && (
          <ImageModal
            src={lightbox.src}
            title={lightbox.title}
            onClose={() => setLightbox(null)}
          />
        )}

        <div className="min-w-0 space-y-5 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <Link to="/" className="text-sm font-bold text-link">
              {t('allIssuesLink')}
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={printDossier}
                className="btn btn-ghost !px-3 !py-1.5 text-xs font-bold"
                title="Print or save as PDF"
              >
                {t('printDossier')}
              </button>
              <button
                onClick={share}
                className="btn btn-ghost !px-3 !py-1.5 text-xs font-bold"
              >
                {copied ? t('copied') : t('share')}
              </button>
              {canModify && !editing && (
                <button
                  onClick={() => setEditing(true)}
                  className="btn btn-ghost !px-3 !py-1.5 text-xs font-bold"
                >
                  {t('editReport')}
                </button>
              )}
              {canModify && (
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="btn btn-ghost !px-3 !py-1.5 text-xs font-bold text-[var(--red)] hover:bg-red-50 dark:hover:bg-red-950/20"
                >
                  {deleting ? 'Deleting…' : t('deleteReport')}
                </button>
              )}
            </div>
          </div>

          <div className="print-only border-b border-black pb-3 mb-4">
            <h2 className="text-xl font-extrabold uppercase">
              Municipal Grievance Dossier · Fix My City
            </h2>
            <p className="text-xs">
              Tracking ID: {issue.trackingCode || issue._id} · Generated on{' '}
              {new Date().toLocaleString()}
            </p>
          </div>

          <div className="panel space-y-4 p-5 sm:p-6">
            {editing ? (
              <form onSubmit={saveEdit} className="space-y-3">
                <div className="label">{t('editReport')}</div>
                <input
                  className="input font-bold"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  required
                />
                <textarea
                  className="input"
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                />
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    className="input"
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t(c)}
                      </option>
                    ))}
                  </select>
                  <select
                    className="input"
                    value={editForm.severity}
                    onChange={(e) => setEditForm({ ...editForm, severity: e.target.value })}
                  >
                    {SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {t(s)}
                      </option>
                    ))}
                  </select>
                  <select
                    className="input"
                    value={editForm.ward}
                    onChange={(e) => setEditForm({ ...editForm, ward: e.target.value })}
                  >
                    <option value="">{t('selectWard')}</option>
                    {WARDS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  className="input"
                  placeholder={t('landmarkPlaceholder')}
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                />
                <div className="flex gap-2">
                  <button className="btn btn-primary !py-2 text-xs" disabled={savingEdit}>
                    {savingEdit ? 'Saving…' : t('saveChanges')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost !py-2 text-xs"
                    onClick={() => setEditing(false)}
                  >
                    {t('cancelEdit')}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex items-start gap-4">
                  <div className="no-print">
                    <UpvoteButton
                      big
                      issue={issue}
                      onChange={(u) => setIssue({ ...issue, ...u })}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    {issue.trackingCode && (
                      <span className="inline-block mb-1.5 font-mono text-xs font-bold bg-soft text-ink px-2 py-0.5 rounded-md border border-line">
                        {issue.trackingCode}
                      </span>
                    )}
                    <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">
                      {issue.title}
                    </h1>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
                      <StatusChip status={issue.status} />
                      <UrgentChip issue={issue} />
                      {issue.severity && <SeverityChip severity={issue.severity} />}
                      {issue.isAnonymous && (
                        <span className="chip" style={{ '--c': 'var(--muted)' }}>
                          🕵️ {t('anonymousBadge')}
                        </span>
                      )}
                      <span>
                        {CATEGORY_ICON[issue.category]} {t(issue.category)}
                      </span>
                      <span>· By {reporterDisplay}</span>
                      <span>· {timeAgo(issue.createdAt)}</span>
                      <span className="print-only font-bold">
                        · Upvotes: {issue.upvoteCount}
                      </span>
                    </div>
                    {issue.department && (
                      <p className="mt-2 text-sm">
                        {t('assignedTo')}{' '}
                        <b className="text-ink">
                          {t(issue.department)} {t('department')}
                        </b>
                      </p>
                    )}
                  </div>
                </div>

                {issue.imageUrl && !issue.resolvedImageUrl && (
                  <div
                    className="relative group cursor-pointer"
                    onClick={() => setLightbox({ src: issue.imageUrl, title: issue.title })}
                  >
                    <img
                      src={issue.imageUrl}
                      alt={issue.title}
                      className="max-h-96 w-full rounded-xl object-cover shadow-sm transition group-hover:brightness-95"
                    />
                    <div className="absolute bottom-2 right-2 rounded-lg bg-black/60 px-2.5 py-1 text-xs text-white backdrop-blur opacity-80 group-hover:opacity-100 no-print">
                      🔍 {t('clickToZoom')}
                    </div>
                  </div>
                )}

                {issue.resolvedImageUrl && (
                  <div className="rounded-xl border border-line bg-soft/40 p-3 space-y-2">
                    <div className="label flex items-center gap-1.5">
                      <span>✅</span> {t('resolutionProof')}
                    </div>
                    <div className={`grid gap-3 ${issue.imageUrl ? 'sm:grid-cols-2' : ''}`}>
                      {issue.imageUrl && (
                        <div
                          className="cursor-pointer group"
                          onClick={() =>
                            setLightbox({ src: issue.imageUrl, title: `${issue.title} (${t('beforePhoto')})` })
                          }
                        >
                          <div className="text-xs font-bold text-muted mb-1">
                            {t('beforePhoto')}
                          </div>
                          <img
                            src={issue.imageUrl}
                            alt="Reported evidence"
                            className="h-48 w-full rounded-lg object-cover border border-line group-hover:brightness-95 transition"
                          />
                        </div>
                      )}
                      <div
                        className="cursor-pointer group"
                        onClick={() =>
                          setLightbox({
                            src: issue.resolvedImageUrl,
                            title: `${issue.title} (${t('afterPhoto')})`,
                          })
                        }
                      >
                        <div className="text-xs font-bold text-[var(--green)] mb-1">
                          {t('afterPhoto')}
                        </div>
                        <img
                          src={issue.resolvedImageUrl}
                          alt="Resolution proof"
                          className="h-48 w-full rounded-lg object-cover border border-[var(--green)] group-hover:brightness-95 transition"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="label">{t('issueDesc')}</div>
                  <p className="whitespace-pre-line leading-relaxed text-sm sm:text-base">
                    {issue.description || 'No description provided.'}
                  </p>
                </div>

                {(issue.address || issue.ward) && (
                  <div className="text-xs text-muted flex flex-wrap items-center gap-2 pt-1">
                    <span>📍</span>
                    <b>{t('locationLabel')}:</b>
                    <span>{issue.address}</span>
                    {issue.ward && (
                      <span className="rounded-full bg-soft px-2 py-0.5 font-bold text-ink">
                        {issue.ward}
                      </span>
                    )}
                  </div>
                )}

                {issue.aiSuggestedCategory && (
                  <div className="rounded-xl border border-line bg-surface p-4 space-y-2 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-xs flex items-center gap-1.5 text-ink">
                        <span>🤖</span> {t('visionEvidence')}
                      </span>
                      <span
                        className="chip"
                        style={{
                          '--c':
                            (issue.aiConfidence || 0) >= 0.7 ? 'var(--green)' : 'var(--amber)',
                        }}
                      >
                        {Math.round((issue.aiConfidence || 0) * 100)}% {t('aiConfidence')}
                      </span>
                    </div>
                    <div className="text-xs text-muted">
                      {t('modelIdentified')}: <b>{t(issue.aiSuggestedCategory)}</b>
                    </div>
                    {issue.aiCues && issue.aiCues.length > 0 && (
                      <div className="space-y-1 pt-1.5 border-t border-line/60">
                        {(AI_CUES[issue.aiSuggestedCategory]?.[lang] || issue.aiCues).map(
                          (cue, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-1.5 text-xs text-muted"
                            >
                              <span className="text-[var(--green)] font-bold">✓</span>
                              <span>{cue}</span>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="panel p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-bold">{t('resolutionProgress')}</h2>
            <ol className="flex items-start">
              {STATUSES.map((s, i) => (
                <li key={s} className="flex flex-1 items-start last:flex-none">
                  <div className="flex w-16 flex-col items-center text-center">
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-full text-sm font-extrabold ${
                        i <= reached
                          ? 'bg-accent text-on-accent'
                          : 'bg-soft text-muted'
                      }`}
                    >
                      {i <= reached ? '✓' : i + 1}
                    </span>
                    <span className="mt-1 text-[11px] font-medium leading-tight">
                      {t(s)}
                    </span>
                  </div>
                  {i < STATUSES.length - 1 && (
                    <div
                      className={`mt-4 h-1 flex-1 rounded ${
                        i < reached ? 'bg-accent' : 'bg-soft'
                      }`}
                    />
                  )}
                </li>
              ))}
            </ol>
            <ul className="mt-5 space-y-1.5 text-xs text-muted border-t border-line pt-3">
              {[...(issue.statusHistory || [])].reverse().map((h, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-accent">•</span>
                  <span>
                    <b className="text-ink">{t(h.status)}</b> ·{' '}
                    {new Date(h.at).toLocaleString()}
                    {h.by?.name ? ` · by ${h.by.name}` : ''}
                    {h.department ? ` · ${h.department}` : ''}
                    {h.note ? ` · “${h.note}”` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel p-5 sm:p-6 no-print">
            <h2 className="mb-4 text-lg font-bold">
              {t('discussionTitle')} ({issue.comments?.length || 0})
            </h2>
            <ul className="space-y-3">
              {(issue.comments || []).map((c) => (
                <li key={c._id} className="flex gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-extrabold text-on-primary">
                    {c.user?.name?.[0]}
                  </span>
                  <div className="min-w-0 flex-1 rounded-xl bg-soft px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <b>{c.user?.name}</b>
                      {c.user?.role === 'admin' && (
                        <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-on-accent">
                          Official
                        </span>
                      )}
                      <span className="text-xs text-muted">{timeAgo(c.createdAt)}</span>
                    </div>
                    <p className="mt-1 break-words text-sm leading-relaxed">{c.text}</p>
                  </div>
                </li>
              ))}
              {!issue.comments?.length && (
                <li className="text-sm text-muted">
                  No comments yet. Add details or updates to assist municipal resolution.
                </li>
              )}
            </ul>

            {user ? (
              <form onSubmit={post} className="mt-4 space-y-2">
                <div className="relative">
                  <input
                    className="input pr-16"
                    aria-label="Add a comment"
                    placeholder={t('addCommentPlaceholder')}
                    maxLength={600}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary !py-1.5 !px-3 absolute right-1.5 top-1/2 -translate-y-1/2 text-xs"
                    disabled={!text.trim()}
                  >
                    {t('postBtn')}
                  </button>
                </div>
                <div className="flex justify-between items-center text-[11px] text-muted px-1">
                  <span>Keep civic discussions respectful and relevant to the repair.</span>
                  <span>{600 - text.length} left</span>
                </div>
              </form>
            ) : (
              <p className="mt-4 text-sm text-muted">
                <Link className="font-bold text-link" to="/login">
                  {t('login')}
                </Link>{' '}
                to join the community discussion.
              </p>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-3 lg:col-span-2">
          <div className="panel p-3">
            <div className="label mb-2 px-1">{t('locationLabel')}</div>
            <IssueMap
              issues={[issue]}
              center={[issue.location.lat, issue.location.lng]}
              zoom={16}
              height={380}
            />
            {issue.address && (
              <p className="mt-2 text-sm text-muted px-1">📍 {issue.address}</p>
            )}
            <p className="text-xs text-muted px-1">
              GPS: {issue.location.lat.toFixed(5)}, {issue.location.lng.toFixed(5)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  FMC.pages = FMC.pages || {};
  FMC.pages.IssueDetail = IssueDetail;
})(window.FMC);
