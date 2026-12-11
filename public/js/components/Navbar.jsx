(function (FMC) {
  const { useState, useEffect } = React;
  const { useAuth, useI18n } = FMC;
  const { Link, NavLink, useNavigate } = FMC.router;
  const { Logo, ThemeToggle, LanguageSelector } = FMC.components;

  function Navbar() {
    const { user, logout } = useAuth();
    const { t } = useI18n();
    const nav = useNavigate();
    const [unread, setUnread] = useState(0);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
      if (!user) {
        setUnread(0);
        return;
      }
      const loadUnread = () =>
        FMC.api
          .notifications()
          .then((n) => setUnread(n.filter((x) => !x.isRead).length))
          .catch(() => {});
      loadUnread();
      const timer = setInterval(loadUnread, 15000);
      return () => clearInterval(timer);
    }, [user]);

    const closeMenu = () => setMobileMenuOpen(false);
    const linkCls = ({ isActive }) =>
      `rounded-lg px-3 py-1.5 text-sm font-bold transition ${
        isActive ? 'bg-white text-[#0E2038]' : 'text-white/80 hover:bg-white/10 hover:text-white'
      }`;
    const mobileLinkCls = ({ isActive }) =>
      `block rounded-xl px-4 py-2.5 text-base font-bold transition ${
        isActive ? 'bg-white text-[#0E2038]' : 'text-white hover:bg-white/10'
      }`;

    return (
      <header
        className="sticky top-0 z-[1000] bg-[var(--nav)] shadow-md no-print"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5">
          <Link to="/" className="mr-3 shrink-0">
            <Logo />
          </Link>

          <div className="hidden md:flex items-center gap-1.5">
            <NavLink to="/" end className={linkCls}>
              {t('explore')}
            </NavLink>
            {user && (
              <NavLink to="/my" className={linkCls}>
                {t('myActivity')}
                {unread > 0 && (
                  <span className="ml-1.5 rounded-full bg-accent px-1.5 text-xs text-on-accent font-extrabold">
                    {unread}
                  </span>
                )}
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={linkCls}>
                {t('admin')}
              </NavLink>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <LanguageSelector />
            <ThemeToggle />
            <Link
              to={user ? '/report' : '/login'}
              className="btn btn-accent !py-2 text-xs sm:text-sm font-extrabold"
            >
              {t('report')}
            </Link>
            <div className="hidden md:flex items-center">
              {user ? (
                <button
                  className="rounded-lg px-3 py-2 text-sm font-bold text-white/80 hover:bg-white/10"
                  onClick={() => {
                    logout();
                    nav('/');
                  }}
                >
                  {t('logout')}
                </button>
              ) : (
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-sm font-bold text-white/80 hover:bg-white/10"
                >
                  {t('login')}
                </Link>
              )}
            </div>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden grid h-9 w-9 place-items-center rounded-lg text-white hover:bg-white/10"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[var(--nav)] px-4 py-3 space-y-2">
            <NavLink to="/" end onClick={closeMenu} className={mobileLinkCls}>
              {t('explore')}
            </NavLink>
            {user && (
              <NavLink to="/my" onClick={closeMenu} className={mobileLinkCls}>
                {t('myActivity')}{' '}
                {unread > 0 && (
                  <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs text-on-accent">
                    {unread} unread
                  </span>
                )}
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" onClick={closeMenu} className={mobileLinkCls}>
                {t('admin')}
              </NavLink>
            )}
            <div className="pt-2 border-t border-white/10">
              {user ? (
                <button
                  className="w-full text-left rounded-xl px-4 py-2.5 text-base font-bold text-white/80 hover:bg-white/10"
                  onClick={() => {
                    logout();
                    closeMenu();
                    nav('/');
                  }}
                >
                  {t('logout')} ({user.name})
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="block rounded-xl px-4 py-2.5 text-base font-bold text-accent hover:bg-white/10"
                >
                  {t('login')}
                </Link>
              )}
            </div>
          </div>
        )}
      </header>
    );
  }

  FMC.components.Navbar = Navbar;
})(window.FMC);
