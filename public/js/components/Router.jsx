(function (FMC) {
  const { createContext, useContext, useState, useEffect } = React;
  const RouterCtx = createContext({ path: '/', params: {} });
  const parseHash = () => location.hash.replace(/^#/, '').split('?')[0] || '/';

  function HashRouter({ children }) {
    const [path, setPath] = useState(parseHash());
    useEffect(() => {
      const onHashChange = () => {
        setPath(parseHash());
        window.scrollTo(0, 0);
      };
      addEventListener('hashchange', onHashChange);
      return () => removeEventListener('hashchange', onHashChange);
    }, []);
    return <RouterCtx.Provider value={{ path, params: {} }}>{children}</RouterCtx.Provider>;
  }

  const useNavigate = () => (to, opts = {}) => {
    if (opts.replace) location.replace('#' + to);
    else location.hash = to;
  };

  const useParams = () => useContext(RouterCtx).params;

  function matchPath(pattern, p) {
    if (pattern === '*') return {};
    const pp = pattern.split('/').filter(Boolean);
    const ap = p.split('/').filter(Boolean);
    if (pp.length !== ap.length) return null;
    const params = {};
    for (let i = 0; i < pp.length; i++) {
      if (pp[i][0] === ':') params[pp[i].slice(1)] = decodeURIComponent(ap[i]);
      else if (pp[i] !== ap[i]) return null;
    }
    return params;
  }

  function Routes({ children }) {
    const { path } = useContext(RouterCtx);
    for (const c of React.Children.toArray(children)) {
      const params = matchPath(c.props.path, path);
      if (params) {
        return <RouterCtx.Provider value={{ path, params }}>{c.props.element}</RouterCtx.Provider>;
      }
    }
    return null;
  }

  const Route = () => null;

  function Navigate({ to }) {
    useEffect(() => {
      location.replace('#' + to);
    }, [to]);
    return null;
  }

  function Link({ to, children, ...rest }) {
    return (
      <a href={'#' + to} {...rest}>
        {children}
      </a>
    );
  }

  function NavLink({ to, end, className, children, ...rest }) {
    const { path } = useContext(RouterCtx);
    const isActive = end ? path === to : path === to || path.startsWith(to + '/');
    return (
      <a
        href={'#' + to}
        className={typeof className === 'function' ? className({ isActive }) : className}
        {...rest}
      >
        {children}
      </a>
    );
  }

  FMC.router = { HashRouter, Routes, Route, Navigate, Link, NavLink, useNavigate, useParams };
})(window.FMC);
