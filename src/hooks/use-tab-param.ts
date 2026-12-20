import { useCallback } from "react";
import { useSearchParams } from "react-router";

export function useTabParam<T extends string>(
  allowed: readonly T[],
  fallback: T,
  key = "tab"
): [T, (next: T) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get(key);
  const value = allowed.includes(raw as T) ? (raw as T) : fallback;

  const setValue = useCallback(
    (next: T) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next === fallback) params.delete(key);
          else params.set(key, next);
          return params;
        },
        { replace: true }
      );
    },
    [fallback, key, setSearchParams]
  );

  return [value, setValue];
}
