import { useCallback, useEffect, useState } from 'react';
import { HttpError, NetworkError } from '../../../core/network/IHttpClient';
import { ISessionService, SessionState } from '../models/types';

export interface UseAuthSessionViewModelReturn {
  readonly sessionState: SessionState;
  readonly cerrandoSesion: boolean;
  readonly errorLogout: string | null;
  readonly reintentarValidacion: () => Promise<void>;
  readonly cerrarSesion: () => Promise<boolean>;
  readonly confirmarCierreLocal: () => Promise<void>;
  readonly descartarErrorLogout: () => void;
  readonly notificarLoginExitoso: () => Promise<void>;
}

/**
 * ViewModel para la gestión del ciclo de vida de la sesión (MVVM)
 * - SRP: Controla el estado reactivo de sesión (cargando, autenticado, no_autenticado, fallo_conexion)
 *   y el flujo de cierre de sesión global con aviso explícito ante fallos de red/servidor.
 * - DIP / ISP: Depende de ISessionService.
 */
export const useAuthSessionViewModel = (authService: ISessionService): UseAuthSessionViewModelReturn => {
  const [sessionState, setSessionState] = useState<SessionState>({ status: 'cargando' });
  const [cerrandoSesion, setCerrandoSesion] = useState<boolean>(false);
  const [errorLogout, setErrorLogout] = useState<string | null>(null);

  const verificarSesion = useCallback((): Promise<void> => {
    return authService.validarSesion().then(
      (usuario) => {
        setErrorLogout(null);
        setSessionState(usuario ? { status: 'autenticado', usuario } : { status: 'no_autenticado' });
      },
      (error: unknown) => {
        // Si la consulta falla, conservo el token para poder reintentar.
        setSessionState({
          status: 'fallo_conexion',
          mensaje:
            ((error instanceof HttpError || error instanceof NetworkError) && error.message) ||
            'Fallo de conexión. Reintentar',
        });
      }
    );
  }, [authService]);

  useEffect(() => {
    void verificarSesion();
  }, [verificarSesion]);

  const volverAValidarSesion = useCallback(async (): Promise<void> => {
    setSessionState({ status: 'cargando' });
    await verificarSesion();
  }, [verificarSesion]);

  const cerrarSesion = useCallback(async (): Promise<boolean> => {
    if (cerrandoSesion) {
      return false;
    }

    setCerrandoSesion(true);
    setErrorLogout(null);

    try {
      await authService.logout();
      setSessionState({ status: 'no_autenticado' });
      return true;
    } catch (error: unknown) {
      const detalle =
        (error instanceof HttpError || error instanceof NetworkError || error instanceof Error) &&
        error.message.trim().length > 0
          ? error.message.trim()
          : 'Error de red o del servidor.';
      setErrorLogout(
        `No se pudo revocar la sesión en el servidor (${detalle}). Tu sesión podría permanecer activa en otros dispositivos. Puedes reintentar o cerrar sesión solo en este dispositivo.`
      );
      return false;
    } finally {
      setCerrandoSesion(false);
    }
  }, [authService, cerrandoSesion]);

  const confirmarCierreLocal = useCallback(async (): Promise<void> => {
    setCerrandoSesion(true);
    try {
      if (authService.cerrarSesionLocal) {
        await authService.cerrarSesionLocal();
      }
    } finally {
      setErrorLogout(null);
      setCerrandoSesion(false);
      setSessionState({ status: 'no_autenticado' });
    }
  }, [authService]);

  const descartarErrorLogout = useCallback((): void => {
    setErrorLogout(null);
  }, []);

  return {
    sessionState,
    cerrandoSesion,
    errorLogout,
    reintentarValidacion: volverAValidarSesion,
    cerrarSesion,
    confirmarCierreLocal,
    descartarErrorLogout,
    notificarLoginExitoso: volverAValidarSesion,
  };
};
