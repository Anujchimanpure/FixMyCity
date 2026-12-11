(function (FMC) {
  const { createContext, useContext, useState, useCallback } = React;
  const I18nCtx = createContext({ lang: 'en', setLang: () => {}, t: (k) => k });
  const useI18n = () => useContext(I18nCtx);

  function I18nProvider({ children }) {
    const [lang, setLangState] = useState(() => {
      try {
        return localStorage.getItem('fmc_lang') || 'en';
      } catch {
        return 'en';
      }
    });

    const setLang = (nextLang) => {
      setLangState(nextLang);
      try {
        localStorage.setItem('fmc_lang', nextLang);
      } catch {}
    };

    const t = useCallback(
      (key) => FMC.TRANSLATIONS[lang]?.[key] ?? FMC.TRANSLATIONS.en?.[key] ?? key,
      [lang]
    );

    return <I18nCtx.Provider value={{ lang, setLang, t }}>{children}</I18nCtx.Provider>;
  }

  FMC.I18nProvider = I18nProvider;
  FMC.useI18n = useI18n;
})(window.FMC);
