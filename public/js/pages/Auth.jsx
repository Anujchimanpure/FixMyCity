(function (FMC) {
  const { useState } = React;
  const { useAuth, useToast, useI18n } = FMC;
  const { Link, useNavigate } = FMC.router;

  function Auth({ mode }) {
    const { login, register } = useAuth();
    const { showToast } = useToast();
    const { t } = useI18n();
    const nav = useNavigate();
    const [form, setForm] = useState({ name: '', email: '', password: '' });
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const isLogin = mode === 'login';

    const submit = async (e) => {
      e.preventDefault();
      setErr('');
      setBusy(true);
      try {
        const u = await (isLogin ? login(form) : register(form));
        showToast(`Welcome ${u.name}!`, 'success');
        nav(u.role === 'admin' ? '/admin' : '/');
      } catch (x) {
        setErr(x.message);
      } finally {
        setBusy(false);
      }
    };

    const quick = (email) => setForm({ ...form, email, password: 'password123' });
    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

    return (
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-line bg-surface md:grid-cols-2">
        <div className="hidden bg-[var(--nav)] p-8 text-white md:block">
          <div className="hero-stripes mb-6 h-2 rounded" />
          <h2 className="text-3xl font-extrabold leading-tight">
            Small reports.
            <br />
            <span className="text-accent">Real repairs.</span>
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-white/80">
            <li>📸 Report with a photo and exact location</li>
            <li>▲ Upvote what matters most</li>
            <li>🔔 Get notified when it's fixed</li>
          </ul>
        </div>
        <form onSubmit={submit} className="space-y-3 p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold">
            {isLogin ? 'Welcome back' : 'Join Fix My City'}
          </h1>
          {!isLogin && (
            <div>
              <label htmlFor="name" className="label">
                Full name
              </label>
              <input
                id="name"
                className="input mt-1"
                value={form.name}
                onChange={set('name')}
                required
              />
            </div>
          )}
          <div>
            <label htmlFor="email" className="label">
              Email
            </label>
            <input
              id="email"
              className="input mt-1"
              type="email"
              value={form.email}
              onChange={set('email')}
              required
            />
          </div>
          <div>
            <label htmlFor="pw" className="label">
              Password
            </label>
            <input
              id="pw"
              className="input mt-1"
              type="password"
              value={form.password}
              onChange={set('password')}
              required
              minLength={6}
            />
          </div>
          {err && (
            <p className="text-sm font-medium text-[var(--red)]" role="alert">
              {err}
            </p>
          )}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Please wait…' : isLogin ? t('login') : 'Create account'}
          </button>
          <p className="text-center text-sm text-muted">
            {isLogin ? (
              <>
                New here?{' '}
                <Link className="font-bold text-link" to="/register">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already a member?{' '}
                <Link className="font-bold text-link" to="/login">
                  Login
                </Link>
              </>
            )}
          </p>
          {isLogin && FMC.api.demo && (
            <div className="flex gap-2 border-t border-line pt-3">
              <button
                type="button"
                className="btn btn-ghost flex-1 !text-xs font-bold"
                onClick={() => quick('citizen@civic.test')}
              >
                Fill citizen login
              </button>
              <button
                type="button"
                className="btn btn-ghost flex-1 !text-xs font-bold"
                onClick={() => quick('admin@civic.test')}
              >
                Fill admin login
              </button>
            </div>
          )}
        </form>
      </div>
    );
  }

  FMC.pages = FMC.pages || {};
  FMC.pages.Auth = Auth;
})(window.FMC);
