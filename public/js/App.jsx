(function (FMC) {
  const { HashRouter, Routes, Route, Navigate } = FMC.router;
  const { AuthProvider, I18nProvider, ToastProvider, useAuth } = FMC;
  const { Navbar } = FMC.components;
  const { Home, Auth, Report, IssueDetail, MyIssues, Admin } = FMC.pages;

  function Guard({ role, children }) {
    const { user, ready } = useAuth();
    if (!ready) return <p className="p-8 text-center text-muted">Loading…</p>;
    if (!user) return <Navigate to="/login" replace />;
    if (role && user.role !== role) return <Navigate to="/" replace />;
    return children;
  }

  function App() {
    return (
      <>
        <Navbar />
        <div className="bg-accent px-4 py-1.5 text-center text-xs font-medium text-on-accent no-print">
          Connected to persistent SQLite database · Demo accounts: <b>citizen@civic.test</b> or{' '}
          <b>admin@civic.test</b>, password <b>password123</b>.
        </div>
        <main className="mx-auto max-w-7xl px-4 py-6">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />
            <Route path="/issue/:id" element={<IssueDetail />} />
            <Route
              path="/report"
              element={
                <Guard>
                  <Report />
                </Guard>
              }
            />
            <Route
              path="/my"
              element={
                <Guard>
                  <MyIssues />
                </Guard>
              }
            />
            <Route
              path="/admin"
              element={
                <Guard role="admin">
                  <Admin />
                </Guard>
              }
            />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </>
    );
  }

  try {
    localStorage.getItem('x');
  } catch {
    const mem = {};
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: (k) => mem[k] ?? null,
        setItem: (k, v) => {
          mem[k] = String(v);
        },
        removeItem: (k) => {
          delete mem[k];
        },
      },
    });
  }

  try {
    const t = localStorage.getItem('theme');
    if (t) document.documentElement.dataset.theme = t;
  } catch {}

  ReactDOM.createRoot(document.getElementById('root')).render(
    <HashRouter>
      <AuthProvider>
        <I18nProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </I18nProvider>
      </AuthProvider>
    </HashRouter>
  );
})(window.FMC);
