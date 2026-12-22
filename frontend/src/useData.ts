import { useState, useEffect } from "react";
import { api, errorText } from "./api";
// Adres değiştiğinde önceki yanıtın yeni ekranda görünmesini önler.
export function useData<T>(path: string) {
  const [state, set] = useState<{ path: string; value?: T; error?: string }>({
    path: "",
  });
  useEffect(() => {
    const c = new AbortController();
    // StrictMode ilk deneme bağlamasını temizlediğinde ağ isteği henüz başlamamıştır.
    const timer = setTimeout(() => {
      void api<T>(path, undefined, "GET", c.signal)
        .then((value) => {
          if (!c.signal.aborted) set({ path, value });
        })
        .catch((e) => {
          if (!c.signal.aborted) set({ path, error: errorText(e) });
        });
    }, 0);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [path]);
  return state.path === path || (path.startsWith("workspace?") && state.value)
    ? state
    : { path };
}
