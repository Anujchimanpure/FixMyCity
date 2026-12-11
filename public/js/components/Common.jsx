(function (FMC) {
  const { useState, useEffect } = React;
  const { STATUS_VAR, SEVERITY_VAR, isUrgent } = FMC.constants;
  const { useI18n } = FMC;
  const { useAuth } = FMC;
  const { useToast } = FMC;
  const { useNavigate } = FMC.router;

  function StatusChip({ status }) {
    const { t } = useI18n();
    return (
      <span className="chip" style={{ '--c': STATUS_VAR[status] }}>
        {t(status)}
      </span>
    );
  }

  function UrgentChip({ issue }) {
    const { t } = useI18n();
    return isUrgent(issue) ? <span className="chip chip-solid">{t('urgentChip')}</span> : null;
  }

  function SeverityChip({ severity }) {
    const { t } = useI18n();
    if (!severity) return null;
    return (
      <span className="chip" style={{ '--c': SEVERITY_VAR[severity] || 'var(--muted)' }}>
        {t(severity)}
      </span>
    );
  }

  function Logo({ size = 34 }) {
    const { t } = useI18n();
    return (
      <span className="inline-flex items-center gap-2.5">
        <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
          <rect width="40" height="40" rx="10" fill="#FFC21A" />
          <path
            d="M20 8c-5.5 0-9.5 4.1-9.5 9.4 0 6.6 7.4 13 8.6 14a1.4 1.4 0 0 0 1.8 0c1.2-1 8.6-7.4 8.6-14C29.5 12.1 25.5 8 20 8Z"
            fill="#0E2038"
          />
          <path
            d="m15.8 17.6 3 3 5.6-5.6"
            fill="none"
            stroke="#FFC21A"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="font-display text-xl font-extrabold tracking-tight text-white">
          {t('appName')}
        </span>
      </span>
    );
  }

  function UpvoteButton({ issue, onChange, big }) {
    const { user } = useAuth();
    const { showToast } = useToast();
    const nav = useNavigate();
    const [busy, setBusy] = useState(false);

    const click = async (e) => {
      e.preventDefault();
      if (!user) return nav('/login');
      setBusy(true);
      try {
        const r = await FMC.api.upvote(issue._id);
        onChange?.({ ...issue, ...r });
        showToast(r.hasUpvoted ? 'Upvoted issue (+1)' : 'Upvote removed', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setBusy(false);
      }
    };

    return (
      <button
        onClick={click}
        disabled={busy}
        aria-pressed={issue.hasUpvoted}
        aria-label={`Upvote, ${issue.upvoteCount} so far`}
        className={`flex shrink-0 flex-col items-center justify-center rounded-xl border-2 font-display font-extrabold transition active:scale-95 ${
          big ? 'h-16 w-14 text-lg' : 'h-14 w-12'
        } ${
          issue.hasUpvoted
            ? 'border-accent bg-accent text-on-accent'
            : 'border-line bg-surface text-ink hover:border-ink'
        }`}
      >
        <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true">
          <path d="M7 0 14 10H0Z" fill="currentColor" />
        </svg>
        <span className="text-base leading-tight">{issue.upvoteCount}</span>
      </button>
    );
  }

  function ImageModal({ src, title, onClose }) {
    useEffect(() => {
      const onKey = (e) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    if (!src) return null;
    return (
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm no-print"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-surface p-3 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-line pb-2 mb-2">
            <span className="font-display font-bold text-sm text-ink truncate pr-4">
              {title || 'Photo Evidence'}
            </span>
            <button
              onClick={onClose}
              className="rounded-lg px-2.5 py-1 text-sm font-bold text-muted hover:bg-soft hover:text-ink"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
          <img
            src={src}
            alt={title || 'Enlarged photo'}
            className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain mx-auto"
          />
        </div>
      </div>
    );
  }

  function ThemeToggle() {
    const [dark, setDark] = useState(() =>
      document.documentElement.dataset.theme
        ? document.documentElement.dataset.theme === 'dark'
        : matchMedia('(prefers-color-scheme: dark)').matches
    );

    const flip = () => {
      const next = dark ? 'light' : 'dark';
      setDark(!dark);
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('theme', next);
      } catch {}
    };

    return (
      <button
        onClick={flip}
        aria-label="Toggle dark mode"
        className="grid h-9 w-9 place-items-center rounded-lg text-lg text-white hover:bg-white/10"
      >
        {dark ? '☀️' : '🌙'}
      </button>
    );
  }

  function LanguageSelector() {
    const { lang, setLang } = useI18n();
    return (
      <div className="relative inline-flex items-center">
        <label htmlFor="lang-select" className="sr-only">
          Language
        </label>
        <div className="flex items-center rounded-lg bg-white/10 px-2 py-1 border border-white/20 text-white hover:bg-white/20 transition">
          <span className="text-xs mr-1" aria-hidden="true">
            🌐
          </span>
          <select
            id="lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            aria-label="Language selection"
            className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
          >
            <option value="en" className="bg-[#0E2038] text-white">
              English
            </option>
            <option value="mr" className="bg-[#0E2038] text-white">
              मराठी
            </option>
            <option value="hi" className="bg-[#0E2038] text-white">
              हिंदी
            </option>
          </select>
        </div>
      </div>
    );
  }

  FMC.components = {
    StatusChip,
    UrgentChip,
    SeverityChip,
    Logo,
    UpvoteButton,
    ImageModal,
    ThemeToggle,
    LanguageSelector,
  };
})(window.FMC);
