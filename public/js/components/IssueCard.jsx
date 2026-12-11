(function (FMC) {
  const { CATEGORY_ICON, timeAgo } = FMC.constants;
  const { useI18n } = FMC;
  const { Link } = FMC.router;
  const { StatusChip, UrgentChip, SeverityChip, UpvoteButton } = FMC.components;

  function IssueCard({ issue, onChange, onFocusMap, onOpenImage }) {
    const { t } = useI18n();
    const reporterDisplay = issue.isAnonymous
      ? t('anonymousCitizen')
      : issue.reportedBy?.name || t('citizen');
    const commentsCount = issue.commentCount ?? issue.comments?.length ?? 0;

    return (
      <div className="panel flex gap-3 p-3 transition hover:border-ink">
        <UpvoteButton issue={issue} onChange={onChange} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <Link
              to={`/issue/${issue._id}`}
              className="block font-display text-[15px] font-bold leading-snug hover:underline truncate"
            >
              {issue.title}
            </Link>
            {issue.trackingCode && (
              <span className="shrink-0 font-mono text-[10px] font-bold text-muted bg-soft px-1.5 py-0.5 rounded">
                {issue.trackingCode}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <StatusChip status={issue.status} />
            <UrgentChip issue={issue} />
            {(issue.severity === 'High' || issue.severity === 'Critical') && (
              <SeverityChip severity={issue.severity} />
            )}
            {issue.isAnonymous && (
              <span className="chip" style={{ '--c': 'var(--muted)' }}>
                🕵️ {t('anonymousBadge')}
              </span>
            )}
            <span>
              {CATEGORY_ICON[issue.category]} {t(issue.category)}
            </span>
            <span>· {reporterDisplay}</span>
            <span>· {timeAgo(issue.createdAt)}</span>
            {commentsCount > 0 && <span>· 💬 {commentsCount}</span>}
          </div>
          {issue.address && (
            <p className="mt-1 truncate text-xs text-muted">
              📍 {issue.address}
              {issue.ward ? ` · ${issue.ward}` : ''}
            </p>
          )}
          {onFocusMap && (
            <button
              type="button"
              onClick={() => onFocusMap(issue)}
              className="mt-2 text-xs font-bold text-link hover:underline inline-flex items-center gap-1"
            >
              <span>📍 {t('explore')}</span>
            </button>
          )}
        </div>
        {issue.imageUrl && (
          <button
            type="button"
            onClick={() => (onOpenImage ? onOpenImage(issue.imageUrl, issue.title) : null)}
            className="shrink-0 group relative overflow-hidden rounded-lg focus:outline-none"
            title={t('clickToZoom')}
          >
            <img
              src={issue.imageUrl}
              alt=""
              className="h-14 w-14 rounded-lg object-cover transition group-hover:scale-105"
            />
            <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs">
              🔍
            </span>
          </button>
        )}
      </div>
    );
  }

  FMC.components.IssueCard = IssueCard;
})(window.FMC);
