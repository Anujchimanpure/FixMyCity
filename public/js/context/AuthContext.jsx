(function (FMC) {
  const { createContext, useContext, useState, useEffect, useCallback } = React;
  const AuthCtx = createContext(null);
  const useAuth = () => useContext(AuthCtx);

  function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
      if (!localStorage.getItem('token')) {
        setReady(true);
        return;
      }
      FMC.api
        .me()
        .then((r) => setUser(r.user))
        .catch(() => localStorage.removeItem('token'))
        .finally(() => setReady(true));
    }, []);

    const finish = (r) => {
      localStorage.setItem('token', r.token);
      setUser(r.user);
      return r.user;
    };

    const login = useCallback((b) => FMC.api.login(b).then(finish), []);
    const register = useCallback((b) => FMC.api.register(b).then(finish), []);
    const logout = () => {
      localStorage.removeItem('token');
      setUser(null);
    };

    return (
      <AuthCtx.Provider value={{ user, ready, login, register, logout }}>
        {children}
      </AuthCtx.Provider>
    );
  }

  FMC.AuthProvider = AuthProvider;
  FMC.useAuth = useAuth;
})(window.FMC);
