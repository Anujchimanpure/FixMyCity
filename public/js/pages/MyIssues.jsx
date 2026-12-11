(function (FMC) {
  const { useState, useEffect } = React;
  const { timeAgo } = FMC.constants;
  const { useToast, useI18n } = FMC;
  const { Link } = FMC.router;
  const { IssueCard } = FMC.components;

  function MyIssues() {
    const { showToast } = useToast();
    const { t } = useI18n();
    const [issues, setIssues] = useState([]);
    const [upvoted, setUpvoted] = useState([]);
    const [notes, setNotes] = useState([]);
    const [tab, setTab] = useState('mine');

    useEffect(() => {
      FMC.api.listIssues({ mine: 1, sort: 'new' }).then(setIssues).catch(() => {});
      FMC.api.listIssues({ upvoted: 1, sort: 'new' }).then(setUpvoted).catch(() => {});
      FMC.api.notifications().then(setNotes).catch(() => {});
    }, []);

    const handleMarkAllRead = async () => {
      await FMC.api.markRead();
      setNotes((prev) => prev.map((n) => ({ ...n, isRead: true })));
      showToast('All notifications marked as read', 'info');
    };

    const handleOpenNotification = async (n) => {
      if (!n.isRead) {
        FMC.api.markOneRead(n._id).catch(() => {});
        setNotes((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      }
    };

    const fixed = issues.filter((i) => i.status === 'Resolved').length;
    const votes = issues.reduce((a, i) => a + i.upvoteCount, 0);

    return (
      <div className="space-y-5">
        <h1 className="text-3xl font-extrabold">{t('myActivityTitle')}</h1>
        <div className="grid grid-cols-3 gap-3">
          {[
            [t('reportedStat'), issues.length],
            [t('fixedStat'), fixed],
            ['Upvotes earned', votes],
          ].map(([k, v]) => (
            <div key={k} className="panel p-4">
              <div className="font-display text-3xl font-extrabold tabular-nums">{v}</div>
              <div className="label mt-1">{k}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          <section className="min-w-0 space-y-3 lg:col-span-2">
            <div className="flex border-b border-line gap-2">
              <button
                onClick={() => setTab('mine')}
                className={`pb-2 text-sm font-bold transition border-b-2 ${
                  tab === 'mine'
                    ? 'border-primary text-ink'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {t('issuesReportedByMe')} ({issues.length})
              </button>
              <button
                onClick={() => setTab('upvoted')}
                className={`pb-2 text-sm font-bold transition border-b-2 ${
                  tab === 'upvoted'
                    ? 'border-primary text-ink'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {t('issuesIBacked')} ({upvoted.length})
              </button>
            </div>

            {tab === 'mine' ? (
              issues.length === 0 ? (
                <div className="panel p-6 text-center space-y-2">
                  <p className="text-muted">You have not reported any civic issues yet.</p>
                  <Link
                    className="btn btn-accent !py-2 text-xs font-bold inline-flex"
                    to="/report"
                  >
                    {t('reportIssue')} →
                  </Link>
                </div>
              ) : (
                issues.map((i) => (
                  <IssueCard
                    key={i._id}
                    issue={i}
                    onChange={(u) =>
                      setIssues((l) => l.map((x) => (x._id === u._id ? { ...x, ...u } : x)))
                    }
                  />
                ))
              )
            ) : upvoted.length === 0 ? (
              <div className="panel p-6 text-center space-y-2">
                <p className="text-muted">You have not upvoted any issues yet.</p>
                <Link className="btn btn-ghost !py-2 text-xs font-bold inline-flex" to="/">
                  {t('explore')} →
                </Link>
              </div>
            ) : (
              upvoted.map((i) => (
                <IssueCard
                  key={i._id}
                  issue={i}
                  onChange={(u) =>
                    setUpvoted((l) => l.map((x) => (x._id === u._id ? { ...x, ...u } : x)))
                  }
                />
              ))
            )}
          </section>

          <section className="min-w-0">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xl font-bold">{t('notificationsTitle')}</h2>
              {notes.some((x) => !x.isRead) && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs font-bold text-link hover:underline"
                >
                  {t('markAllRead')}
                </button>
              )}
            </div>
            <div className="panel divide-y divide-line overflow-hidden">
              {notes.length === 0 ? (
                <p className="p-4 text-sm text-muted">{t('noNotifications')}</p>
              ) : (
                notes.map((n) => (
                  <Link
                    key={n._id}
                    to={`/issue/${n.issueId}`}
                    onClick={() => handleOpenNotification(n)}
                    className={`block p-3.5 text-sm hover:bg-soft transition ${
                      n.isRead ? '' : 'bg-accent/15 font-bold'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-base">{n.isRead ? '🔔' : '🟡'}</span>
                      <div className="flex-1 min-w-0">
                        <div>{n.message}</div>
                        <div className="text-xs font-normal text-muted mt-0.5">
                          {timeAgo(n.createdAt)}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  FMC.pages = FMC.pages || {};
  FMC.pages.MyIssues = MyIssues;
})(window.FMC);
