(function (FMC) {
  const { useState, useEffect, useMemo, useCallback } = React;
  const {
    CATEGORIES,
    STATUSES,
    SEVERITIES,
    DEPARTMENTS,
    STATUS_VAR,
    SEVERITY_VAR,
    CATEGORY_ICON,
    isUrgent,
    avgFixDays,
    timeAgo,
  } = FMC.constants;
  const { useToast, useI18n } = FMC;
  const { Link } = FMC.router;
  const { UrgentChip } = FMC.components;

  function Admin() {
    const { showToast } = useToast();
    const { t } = useI18n();
    const [issues, setIssues] = useState([]);
    const [statsData, setStatsData] = useState(null);
    const [f, setF] = useState({ category: '', status: '', severity: '', urgent: false, q: '' });
    const [sortBy, setSortBy] = useState('votes');
    const [sortOrder, setSortOrder] = useState('desc');
    const [note, setNote] = useState('');
    const [proofFile, setProofFile] = useState(null);
    const [msg, setMsg] = useState('');

    const load = useCallback(() => {
      FMC.api.listIssues({ sort: 'upvotes' }).then(setIssues).catch(() => {});
      FMC.api.stats().then(setStatsData).catch(() => {});
    }, []);

    useEffect(() => {
      load();
    }, [load]);

    const shown = useMemo(() => {
      const list = issues.filter((i) => {
        const matchCat = !f.category || i.category === f.category;
        const matchStatus = !f.status || i.status === f.status;
        const matchSev = !f.severity || i.severity === f.severity;
        const matchUrgent = !f.urgent || isUrgent(i);
        const text = `${i.trackingCode || ''} ${i.title} ${i.reportedBy?.name || ''} ${
          i.address || ''
        } ${i.ward || ''} ${i.department || ''}`.toLowerCase();
        const matchQ = !f.q || text.includes(f.q.toLowerCase().trim());
        return matchCat && matchStatus && matchSev && matchUrgent && matchQ;
      });

      return [...list].sort((a, b) => {
        let res = 0;
        if (sortBy === 'votes') res = b.upvoteCount - a.upvoteCount;
        else if (sortBy === 'date') res = new Date(b.createdAt) - new Date(a.createdAt);
        else if (sortBy === 'title') res = a.title.localeCompare(b.title);
        else if (sortBy === 'status') res = a.status.localeCompare(b.status);
        return sortOrder === 'asc' ? -res : res;
      });
    }, [issues, f, sortBy, sortOrder]);

    const by = (k, vals) =>
      Object.fromEntries(vals.map((v) => [v, issues.filter((i) => i[k] === v).length]));
    const byStatus = by('status', STATUSES);
    const byCat = by('category', CATEGORIES);
    const byDept = {
      ...by('department', DEPARTMENTS),
      [t('unassigned')]: issues.filter((i) => !i.department).length,
    };

    const fix = avgFixDays(issues);
    const pending = issues.length - byStatus.Resolved;

    const flash = (m) => {
      setMsg(m);
      showToast(m, 'success');
      setTimeout(() => setMsg(''), 3500);
    };

    const patch = async (i, status, department, severity) => {
      try {
        const statusChanging = status !== i.status;
        await FMC.api.updateStatus(
          i._id,
          status,
          statusChanging ? note || undefined : undefined,
          department,
          severity,
          statusChanging ? proofFile : undefined
        );
        if (statusChanging) {
          flash(`Status updated to ${status}. Citizen notifications sent.`);
          setNote('');
          setProofFile(null);
        } else {
          flash('Issue assignment updated.');
        }
        load();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };

    const toggleSort = (col) => {
      if (sortBy === col) {
        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
      } else {
        setSortBy(col);
        setSortOrder('desc');
      }
    };

    const exportCSV = () => {
      const headers = [
        'Tracking Code',
        'Issue ID',
        'Title',
        'Category',
        'Severity',
        'Status',
        'Department',
        'Ward',
        'Upvotes',
        'Reported By',
        'Is Anonymous',
        'Address',
        'Latitude',
        'Longitude',
        'Created At',
      ];
      const rows = shown.map((i) => [
        i.trackingCode || '',
        i._id,
        `"${(i.title || '').replace(/"/g, '""')}"`,
        i.category,
        i.severity || 'Medium',
        i.status,
        i.department || 'Unassigned',
        `"${(i.ward || '').replace(/"/g, '""')}"`,
        i.upvoteCount,
        `"${(i.reportedBy?.name || '').replace(/"/g, '""')}"`,
        i.isAnonymous ? 'YES' : 'NO',
        `"${(i.address || '').replace(/"/g, '""')}"`,
        i.location.lat,
        i.location.lng,
        i.createdAt,
      ]);
      const csvContent =
        'data:text/csv;charset=utf-8,' +
        [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const link = document.createElement('a');
      link.setAttribute('href', encodeURI(csvContent));
      link.setAttribute(
        'download',
        `fixmycity_issues_${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Exported issues to CSV file', 'success');
    };

    const resetData = async () => {
      if (
        window.confirm(
          'Reset the SQLite database back to initial sample Ahilyanagar issues? All changes will be reseeded.'
        )
      ) {
        await FMC.api.resetDemo();
        load();
        showToast('Database reset to initial sample state', 'success');
      }
    };

    const Tile = ({ label, value, color }) => (
      <div className="panel p-4">
        <div className="label">{label}</div>
        <div
          className="mt-1 font-display text-4xl font-extrabold tabular-nums"
          style={{ color: color || 'var(--ink)' }}
        >
          {value}
        </div>
      </div>
    );

    const Bars = ({ data, colors }) => {
      const max = Math.max(1, ...Object.values(data));
      return Object.entries(data).map(([k, v]) => (
        <div key={k} className="mb-2 flex items-center gap-3 text-sm">
          <span className="w-28 shrink-0 text-muted truncate">{t(k)}</span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-soft">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${(v / max) * 100}%`, background: colors?.[k] || 'var(--primary)' }}
            />
          </div>
          <span className="w-6 text-right font-bold tabular-nums">{v}</span>
        </div>
      ));
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-extrabold">{t('adminDashboard')}</h1>
          <div className="flex items-center gap-2">
            <button onClick={exportCSV} className="btn btn-ghost !py-2 text-xs font-bold">
              {t('exportCsv')}
            </button>
            <button
              onClick={resetData}
              className="btn btn-ghost !py-2 text-xs font-bold text-muted hover:text-ink"
            >
              {t('resetDemoData')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Tile label={t('all')} value={issues.length} />
          <Tile label="Pending" value={pending} color="var(--amber)" />
          <Tile
            label={t('urgentChip')}
            value={issues.filter(isUrgent).length}
            color="var(--red)"
          />
          <Tile label={t('Resolved')} value={byStatus.Resolved} color="var(--green)" />
          <Tile label={t('avgDaysStat')} value={fix == null ? '–' : fix.toFixed(1)} />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="panel p-5">
            <h2 className="mb-3 text-lg font-bold">{t('issuesByStatus')}</h2>
            <Bars data={byStatus} colors={STATUS_VAR} />
          </div>
          <div className="panel p-5">
            <h2 className="mb-3 text-lg font-bold">{t('issuesByCategory')}</h2>
            <Bars data={byCat} />
          </div>
          <div className="panel p-5">
            <h2 className="mb-3 text-lg font-bold">{t('issuesByDepartment')}</h2>
            <Bars data={byDept} />
          </div>
        </div>

        <div className="panel space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="input !w-auto min-w-[12rem] flex-1 !py-1.5"
              placeholder={t('searchTable')}
              value={f.q}
              onChange={(e) => setF({ ...f, q: e.target.value })}
            />
            <select
              className="input !w-auto !py-1.5 font-medium"
              aria-label="Category"
              value={f.category}
              onChange={(e) => setF({ ...f, category: e.target.value })}
            >
              <option value="">
                {t('all')} {t('issuesByCategory')}
              </option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(c)}
                </option>
              ))}
            </select>
            <select
              className="input !w-auto !py-1.5 font-medium"
              aria-label="Status"
              value={f.status}
              onChange={(e) => setF({ ...f, status: e.target.value })}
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
              aria-label="Severity"
              value={f.severity}
              onChange={(e) => setF({ ...f, severity: e.target.value })}
            >
              <option value="">{t('anySeverity')}</option>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {t(s)}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm font-bold cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={f.urgent}
                onChange={(e) => setF({ ...f, urgent: e.target.checked })}
              />{' '}
              {t('urgentChip')}
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              className="input flex-1 min-w-[14rem] !py-1.5 text-xs font-medium"
              aria-label="Note to citizens"
              placeholder={t('statusNotePlaceholder')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <label className="btn btn-ghost !py-1.5 text-xs font-bold cursor-pointer">
              <span>📷 {proofFile ? proofFile.name : t('attachProof')}</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              />
            </label>
            {proofFile && (
              <button
                type="button"
                onClick={() => setProofFile(null)}
                className="text-xs font-bold text-[var(--red)] hover:underline"
              >
                ✕
              </button>
            )}
            {note && <span className="text-xs text-muted shrink-0">{t('noteActive')}</span>}
          </div>

          {msg && (
            <p className="text-sm font-bold text-[var(--green)]" role="status">
              ✓ {msg}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="label border-b border-line">
                  <th
                    className="p-2.5 cursor-pointer hover:text-ink select-none"
                    onClick={() => toggleSort('votes')}
                  >
                    ▲ {sortBy === 'votes' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th
                    className="p-2.5 cursor-pointer hover:text-ink select-none"
                    onClick={() => toggleSort('title')}
                  >
                    Issue {sortBy === 'title' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">{t('severityLabel')}</th>
                  <th className="p-2.5">Department</th>
                  <th
                    className="p-2.5 cursor-pointer hover:text-ink select-none"
                    onClick={() => toggleSort('status')}
                  >
                    Status {sortBy === 'status' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th
                    className="p-2.5 cursor-pointer hover:text-ink select-none"
                    onClick={() => toggleSort('date')}
                  >
                    Reported {sortBy === 'date' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((i) => (
                  <tr key={i._id} className="hover:bg-soft/40 transition">
                    <td className="p-2.5 font-display text-lg font-extrabold tabular-nums">
                      {i.upvoteCount}
                    </td>
                    <td className="p-2.5 max-w-xs">
                      <div className="flex items-center gap-1.5">
                        {i.trackingCode && (
                          <span className="font-mono text-[10px] font-bold bg-soft px-1.5 py-0.5 rounded text-muted">
                            {i.trackingCode}
                          </span>
                        )}
                        <Link
                          className="font-bold hover:underline truncate block"
                          to={`/issue/${i._id}`}
                        >
                          {i.title}
                        </Link>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted mt-0.5">
                        <UrgentChip issue={i} />
                        <span className="truncate">
                          {i.reportedBy?.name || 'Citizen'}
                          {i.isAnonymous && (
                            <span className="ml-1 text-[10px] text-accent font-extrabold">
                              (Anonymous to public)
                            </span>
                          )}
                        </span>
                        {i.address && <span className="truncate">· {i.address}</span>}
                      </div>
                    </td>
                    <td className="p-2.5 whitespace-nowrap text-xs font-bold">
                      {CATEGORY_ICON[i.category]} {t(i.category)}
                    </td>
                    <td className="p-2.5 whitespace-nowrap">
                      <select
                        className="input !w-auto !py-1 !text-xs font-bold"
                        aria-label="Severity"
                        style={{
                          color: SEVERITY_VAR[i.severity || 'Medium'],
                          borderColor: SEVERITY_VAR[i.severity || 'Medium'],
                        }}
                        value={i.severity || 'Medium'}
                        onChange={(e) => patch(i, i.status, undefined, e.target.value)}
                      >
                        {SEVERITIES.map((s) => (
                          <option key={s} value={s}>
                            {t(s)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5 whitespace-nowrap">
                      <select
                        className="input !w-auto !py-1 !text-xs font-bold"
                        aria-label="Department"
                        value={i.department || ''}
                        onChange={(e) => patch(i, i.status, e.target.value, undefined)}
                      >
                        <option value="">{t('unassigned')}</option>
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {t(d)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5 whitespace-nowrap">
                      <select
                        className="input !w-auto !py-1 !text-xs !font-bold"
                        aria-label="Status"
                        style={{
                          color: STATUS_VAR[i.status],
                          borderColor: STATUS_VAR[i.status],
                        }}
                        value={i.status}
                        onChange={(e) => patch(i, e.target.value, undefined, undefined)}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {t(s)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5 whitespace-nowrap text-xs text-muted">
                      {timeAgo(i.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && (
              <p className="p-6 text-center text-muted">
                No issues match the search and filter criteria.
              </p>
            )}
          </div>
        </div>

        {statsData?.recentLogs?.length > 0 && (
          <div className="panel p-5">
            <h2 className="mb-3 text-lg font-bold">{t('recentAuditLog')}</h2>
            <ul className="divide-y divide-line text-xs">
              {statsData.recentLogs.slice(0, 8).map((log) => (
                <li key={log.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-ink bg-soft px-1.5 py-0.5 rounded mr-2">
                      {log.action}
                    </span>
                    <span className="text-muted">by <b className="text-ink">{log.actorName}</b></span>
                    {log.details && <span className="text-muted"> · {log.details}</span>}
                  </div>
                  <span className="text-muted">{timeAgo(log.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  FMC.pages = FMC.pages || {};
  FMC.pages.Admin = Admin;
})(window.FMC);
