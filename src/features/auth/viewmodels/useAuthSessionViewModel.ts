import { useCallback, useEffect, useState } from 'react';
import { HttpError, NetworkError } from '../../../core/network/IHttpClient';
import { MENSAJE_LOGOUT_GLOBAL_EXITOSO } from '../commands/logoutCommand';
import { ISessionService, SessionState } from '../models/types';

export interface UseAuthSessionViewModelReturn {
  readonly sessionState: SessionState;
  readonly cerrandoSesion: boolean;
  readonly errorLogout: string | null;
  readonly avisoLogoutExitoso: string | null;
  readonly reintentarValidacion: () => Promise<void>;
  readonly cerrarSesion: () => Promise<boolean>;
  readonly confirmarCierreLocal: () => Promise<void>;
  readonly descartarErrorLogout: () => void;
  readonly descartarAvisoLogoutExitoso: () => void;
  readonly notificarLoginExitoso: () => Promise<void>;
}

/**
 * ViewModel para la gestión del ciclo de vida de la sesión (MVVM)
 * - SRP: Controla el estado reactivo de sesión y el flujo estricto de cierre global.
 * - Regla crítica: Muestra "Sesión cerrada en todos los dispositivos" únicamente cuando
 *   POST /api/auth/logout-global responde 200 OK confirmando la revocación.
 * - DIP / ISP: Depende de ISessionService.
 */
export const useAuthSessionViewModel = (authService: ISessionService): UseAuthSessionViewModelReturn => {
  const [sessionState, setSessionState] = useState<SessionState>({ status: 'cargando' });
  const [cerrandoSesion, setCerrandoSesion] = useState<boolean>(false);
  const [errorLogout, setErrorLogout] = useState<string | null>(null);
  const [avisoLogoutExitoso, setAvisoLogoutExitoso] = useState<string | null>(null);

  const verificarSesion = useCallback((): Promise<void> => {
    return authService.validarSesion().then(
      (usuario) => {
        setErrorLogout(null);
        if (usuario) {
          setAvisoLogoutExitoso(null);
        }
        setSessionState(usuario ? { status: 'autenticado', usuario } : { status: 'no_autenticado' });
      },
      (error: unknown) => {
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
    setAvisoLogoutExitoso(null);
    setSessionState({ status: 'cargando' });
    await verificarSesion();
  }, [verificarSesion]);

  const cerrarSesion = useCallback(async (): Promise<boolean> => {
    if (cerrandoSesion) {
      return false;
    }

    setCerrandoSesion(true);
    setErrorLogout(null);
    setAvisoLogoutExitoso(null);

    try {
      const resultado = await authService.logout();
      if (resultado?.revocadoEnServidor === true) {
        setAvisoLogoutExitoso(MENSAJE_LOGOUT_GLOBAL_EXITOSO);
      } else {
        setAvisoLogoutExitoso(null);
      }
      setSessionState({ status: 'no_autenticado' });
      return true;
    } catch (error: unknown) {
      const detalle =
        (error instanceof HttpError || error instanceof NetworkError || error instanceof Error) &&
        error.message.trim().length > 0
          ? error.message.trim()
          : 'Error de red o del servidor.';
      setAvisoLogoutExitoso(null);
      setErrorLogout(
        `No se pudo cerrar la sesión en todos los dispositivos por fallo de conexión o del servidor (${detalle}). Puedes reintentar o cerrar sesión solo en este dispositivo.`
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
      setAvisoLogoutExitoso(null);
      setCerrandoSesion(false);
      setSessionState({ status: 'no_autenticado' });
    }
  }, [authService]);

  const descartarErrorLogout = useCallback((): void => {
    setErrorLogout(null);
  }, []);

  const descartarAvisoLogoutExitoso = useCallback((): void => {
    setAvisoLogoutExitoso(null);
  }, []);

  return {
    sessionState,
    cerrandoSesion,
    errorLogout,
    avisoLogoutExitoso,
    reintentarValidacion: volverAValidarSesion,
    cerrarSesion,
    confirmarCierreLocal,
    descartarErrorLogout,
    descartarAvisoLogoutExitoso,
    notificarLoginExitoso: volverAValidarSesion,
  };
};
