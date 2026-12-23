import { useCallback, useEffect, useState } from "react";

export function useCountdown(initialSeconds = 0) {
  const [endAt, setEndAt] = useState(() => Date.now() + initialSeconds * 1000);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endAt <= Date.now()) return;
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= endAt) clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [endAt]);

  const seconds = Math.max(0, Math.ceil((endAt - now) / 1000));

  const start = useCallback((s: number) => {
    const n = Date.now();
    setNow(n);
    setEndAt(n + s * 1000);
  }, []);

  return { seconds, start };
}
