import { HttpError, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import {
  extraerMensajeApi,
  normalizarEmpleado,
  ResultadoDesactivarEmpleado,
} from '../models/types';

export const MENSAJE_BLOQUEO_LICENCIAS_ACTIVAS =
  'No se puede desactivar al empleado porque aún tiene licencias activas asignadas. Libera sus licencias primero.';

/**
 * CQRS - Command para desactivar un empleado (PATCH /api/empleados/:id/desactivar).
 * - Captura 409 Conflict cuando el empleado aún tiene licencias activas sin liberar
 *   y lanza HttpError con un mensaje claro para la interfaz.
 */
export async function ejecutarDesactivarEmpleadoCommand(
  idEmpleado: string,
  httpClient: IHttpClient,
  secureStorage: ISecureStorage,
  baseUrl: string
): Promise<ResultadoDesactivarEmpleado> {
  const token = await secureStorage.obtenerToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const url = `${baseUrl.replace(/\/$/, '')}/api/empleados/${encodeURIComponent(idEmpleado)}/desactivar`;

  try {
    const response = await httpClient.patch<unknown>(url, {}, headers);

    if (response.ok) {
      const cuerpo = (response.data && typeof response.data === 'object'
        ? response.data
        : {}) as Record<string, unknown>;
      const inner =
        cuerpo.data && typeof cuerpo.data === 'object'
          ? (cuerpo.data as Record<string, unknown>)
          : undefined;
      const empleadoRaw =
        inner && inner.empleado && typeof inner.empleado === 'object'
          ? inner.empleado
          : inner && ('idEmpleado' in inner || 'numeroEmpleado' in inner)
            ? inner
            : undefined;

      return {
        empleado: empleadoRaw ? normalizarEmpleado({ ...empleadoRaw, activo: false }) : undefined,
        mensaje: extraerMensajeApi(response.data, 'Empleado desactivado correctamente.'),
      };
    }

    if (response.status === 409) {
      throw new HttpError(
        409,
        extraerMensajeApi(response.data, MENSAJE_BLOQUEO_LICENCIAS_ACTIVAS),
        response.data
      );
    }

    const mensajeDefecto =
      response.status === 404
        ? 'El empleado ya no existe o fue eliminado.'
        : 'No se pudo desactivar al empleado.';

    throw new HttpError(
      response.status,
      extraerMensajeApi(response.data, mensajeDefecto),
      response.data
    );
  } catch (error: unknown) {
    if (error instanceof HttpError || error instanceof NetworkError) {
      throw error;
    }
    throw new NetworkError('Fallo de conexión al desactivar al empleado. Reintentar');
  }
}
