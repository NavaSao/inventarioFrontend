import { HttpError, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import type { ApiResponse, LogoutResult } from '../models/types';

/**
 * CQRS - Command de Cierre de Sesión Global (Escritura / Mutación)
 * - Intenta revocar la sesión en el servidor mediante POST /api/auth/logout-global
 *   con cabecera Authorization: Bearer <token>, incrementando versionSesion en PostgreSQL
 *   para invalidar todos los JWT en todos los dispositivos.
 * - Si responde 200 OK (o 401 si ya estaba revocado/expirado): elimina el token local.
 * - Si falla por red, timeout o error HTTP (p. ej. 500): NO oculta el error ni borra
 *   silenciosamente el token; lanza NetworkError / HttpError para mostrar el aviso al usuario.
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
      revocadoEnServidor: true,
      mensaje: 'Sesión cerrada correctamente.',
    };
  }

  const url = `${baseUrl.replace(/\/$/, '')}/api/auth/logout-global`;

  try {
    const { status, ok, data: cuerpo } = await httpClient.post<ApiResponse<unknown>>(
      url,
      {},
      { Authorization: `Bearer ${token}` }
    );

    if (ok || status === 200 || status === 401) {
      await secureStorage.eliminarToken();
      const mensajeServidor =
        cuerpo && typeof cuerpo === 'object' && 'message' in cuerpo && typeof cuerpo.message === 'string'
          ? cuerpo.message
          : undefined;
      return {
        revocadoEnServidor: true,
        mensaje: mensajeServidor || 'Sesión cerrada en todos los dispositivos.',
      };
    }

    const mensajeError =
      cuerpo && typeof cuerpo === 'object' && 'message' in cuerpo && typeof cuerpo.message === 'string'
        ? cuerpo.message
        : 'No se pudo revocar la sesión en el servidor.';
    throw new HttpError(status, mensajeError, cuerpo);
  } catch (error: unknown) {
    if (error instanceof HttpError || error instanceof NetworkError) {
      throw error;
    }
    throw new NetworkError(
      'No se pudo contactar al servidor para revocar la sesión en todos los dispositivos.'
    );
  }
}

/**
 * CQRS - Command de Cierre de Sesión Local (Fallback explícito confirmado por el usuario)
 * Elimina el token de este dispositivo cuando el usuario decide salir localmente
 * tras ser informado de que el servidor no pudo revocar la sesión global.
 */
export async function ejecutarLogoutLocalCommand(secureStorage: ISecureStorage): Promise<void> {
  await secureStorage.eliminarToken();
}
