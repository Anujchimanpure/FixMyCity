(function (FMC) {
  const { createContext, useContext, useState, useCallback } = React;
  const ToastCtx = createContext({ showToast: () => {} });
  const useToast = () => useContext(ToastCtx);

  function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const showToast = useCallback((msg, type = 'info') => {
      const id = Math.random().toString(36).slice(2, 9);
      setToasts((prev) => [...prev, { id, msg, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    }, []);

    const remove = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

    return (
      <ToastCtx.Provider value={{ showToast }}>
        {children}
        <div
          className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2 max-w-sm pointer-events-none no-print"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-xl text-sm font-bold border transition-all toast-animate ${
                t.type === 'success'
                  ? 'bg-surface text-ink border-[var(--green)] border-l-4'
                  : t.type === 'error'
                  ? 'bg-surface text-ink border-[var(--red)] border-l-4'
                  : 'bg-primary text-on-primary border-accent border-l-4'
              }`}
            >
              <span>{t.msg}</span>
              <button
                onClick={() => remove(t.id)}
                className="opacity-70 hover:opacity-100 text-xs ml-2"
                aria-label="Dismiss notification"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </ToastCtx.Provider>
    );
  }

  FMC.ToastProvider = ToastProvider;
  FMC.useToast = useToast;
})(window.FMC);
