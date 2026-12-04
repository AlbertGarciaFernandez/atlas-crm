// View choices (filters, sort, view) kept for the browser tab. Never use it for search text or identifiers.
import {useEffect, useState} from 'react';

export function useStoredState<T extends string = string>(key: string, initial: NoInfer<T>) {
  const [value, setValue] = useState<T>(
    () => (sessionStorage.getItem('atlas-view:' + key) as T | null) ?? initial,
  );
  useEffect(() => sessionStorage.setItem('atlas-view:' + key, value), [key, value]);
  return [value, setValue] as const;
}
