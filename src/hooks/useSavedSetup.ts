import { useCallback, useEffect, useState } from 'react';
import type { Dispatch } from 'react';
import { parseSavedSetup, serializeSavedSetup } from '../lib/savedSetup';
import type { CourtDigitalTwinState, TwinAction } from '../types/twin';

const STORAGE_KEY = 'padel-digital-twin.setup.v1';

type SetupNotice = { kind: 'success' | 'error'; message: string };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'No se pudo acceder al almacenamiento local.';
}

export function useSavedSetup(
  state: CourtDigitalTwinState,
  dispatch: Dispatch<TwinAction>,
) {
  const [hasSavedSetup, setHasSavedSetup] = useState(false);
  const [notice, setNotice] = useState<SetupNotice | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === null) return;
      const setup = parseSavedSetup(saved);
      dispatch({ type: 'restore-setup', setup, now: new Date() });
      setHasSavedSetup(true);
      setNotice({ kind: 'success', message: 'Configuración guardada restaurada al cargar.' });
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    }
  }, [dispatch]);

  const saveSetup = useCallback(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeSavedSetup(state));
      setHasSavedSetup(true);
      setNotice({ kind: 'success', message: 'Configuración guardada en este navegador.' });
    } catch (error) {
      setNotice({ kind: 'error', message: errorMessage(error) });
    }
  }, [state]);

  const restoreSetup = useCallback(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === null) {
        setHasSavedSetup(false);
        setNotice({ kind: 'error', message: 'Todavía no hay una configuración guardada.' });
        return;
      }

      const setup = parseSavedSetup(saved);
      dispatch({ type: 'restore-setup', setup, now: new Date() });
      setHasSavedSetup(true);
      setNotice({ kind: 'success', message: 'Configuración restaurada.' });
    } catch (error) {
      setHasSavedSetup(false);
      setNotice({ kind: 'error', message: errorMessage(error) });
    }
  }, [dispatch]);

  return { hasSavedSetup, notice, saveSetup, restoreSetup };
}
