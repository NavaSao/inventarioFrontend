import { HttpError, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import type { ApiResponse, LogoutResult } from '../models/types';

export const MENSAJE_LOGOUT_GLOBAL_EXITOSO = 'Sesión cerrada en todos los dispositivos';

/**
 * CQRS - Command de Cierre de Sesión Global (Escritura / Mutación)
 * - Ejecuta POST /api/auth/logout-global con cabecera Authorization: Bearer <token>.
 * - ÚNICAMENTE cuando el servidor responde 200 OK confirmando la revocación global:
 *   elimina el token local y retorna revocadoEnServidor: true con el mensaje exacto
 *   "Sesión cerrada en todos los dispositivos".
 * - Si responde 401 (sesión ya expirada/inválida): elimina el token local pero NO afirma
 *   cierre global exitoso (revocadoEnServidor: false).
 * - Si falla por red, timeout o error HTTP (p. ej. 500): NO borra el token silenciosamente
 *   ni reporta éxito; propaga NetworkError / HttpError para mostrar el aviso al usuario.
 */
export async function ejecutarLogoutCommand(
  httpClient: IHttpClient,
  secureStorage: ISecureStorage,
  baseUrl: string
): Promise<LogoutResult> {
  const token = await secureStorage.obtenerToken();
  if (!token) {
    await secureStorage.eliminarToken();
    return {
      revocadoEnServidor: false,
      mensaje: 'No había una sesión activa en este dispositivo.',
    };
  }

  const url = `${baseUrl.replace(/\/$/, '')}/api/auth/logout-global`;

  try {
    const { status, ok, data: cuerpo } = await httpClient.post<ApiResponse<unknown>>(
      url,
      {},
      { Authorization: `Bearer ${token}` }
    );

    const cuerpoEsError =
      cuerpo && typeof cuerpo === 'object' && 'status' in cuerpo && cuerpo.status === 'error';

    if (status === 200 && ok && !cuerpoEsError) {
      await secureStorage.eliminarToken();
      return {
        revocadoEnServidor: true,
        mensaje: MENSAJE_LOGOUT_GLOBAL_EXITOSO,
      };
    }

    if (status === 401) {
      await secureStorage.eliminarToken();
      return {
        revocadoEnServidor: false,
        mensaje: 'Tu sesión ya había expirado en el servidor.',
      };
    }

    const mensajeError =
      cuerpo && typeof cuerpo === 'object' && 'message' in cuerpo && typeof cuerpo.message === 'string'
        ? cuerpo.message
        : 'No se pudo cerrar la sesión en todos los dispositivos por un error del servidor.';
    throw new HttpError(status, mensajeError, cuerpo);
  } catch (error: unknown) {
    if (error instanceof HttpError || error instanceof NetworkError) {
      throw error;
    }
    throw new NetworkError(
      'No se pudo cerrar la sesión en todos los dispositivos por un fallo de conexión.'
    );
  }
}

/**
 * CQRS - Command de Cierre de Sesión Local (Fallback explícito confirmado por el usuario)
 * Elimina únicamente el token local cuando el usuario decide salir de este dispositivo
 * tras recibir el aviso de que falló la revocación global en el servidor.
 */
export async function ejecutarLogoutLocalCommand(secureStorage: ISecureStorage): Promise<void> {
  await secureStorage.eliminarToken();
}
