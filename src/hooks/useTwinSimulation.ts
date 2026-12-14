import { useEffect, useReducer } from 'react';
import { initialTwinState, twinReducer } from '../lib/simulation';

export function useTwinSimulation() {
  const [state, dispatch] = useReducer(twinReducer, initialTwinState);

  useEffect(() => {
    const timerId = window.setInterval(() => {
      dispatch({ type: 'tick', now: new Date() });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, []);

  return { state, dispatch };
}
