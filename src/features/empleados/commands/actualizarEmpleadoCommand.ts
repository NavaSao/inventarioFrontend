import { HttpError, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import {
  ActualizarEmpleadoDTO,
  Empleado,
  extraerMensajeApi,
  normalizarCorreoEmpleado,
  normalizarEmpleado,
  normalizarNumeroEmpleado,
} from '../models/types';

/**
 * CQRS - Command para editar los datos de un empleado (PUT /api/empleados/:id).
 * - Envía todos los campos obligatorios normalizados (numeroEmpleado en MAYÚSCULAS, correo en minúsculas).
 * - Propaga HttpError para 400, 404 (no encontrado) y 409 (correo o número duplicado).
 */
export async function ejecutarActualizarEmpleadoCommand(
  idEmpleado: string,
  dto: ActualizarEmpleadoDTO,
  httpClient: IHttpClient,
  secureStorage: ISecureStorage,
  baseUrl: string
): Promise<Empleado> {
  const token = await secureStorage.obtenerToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const payload = {
    nombre: dto.nombre.trim(),
    correo: normalizarCorreoEmpleado(dto.correo),
    numeroEmpleado: normalizarNumeroEmpleado(dto.numeroEmpleado),
    departamento: dto.departamento.trim(),
    cargo: dto.cargo.trim(),
  };

  const url = `${baseUrl.replace(/\/$/, '')}/api/empleados/${encodeURIComponent(idEmpleado)}`;

  try {
    const response = await httpClient.put<unknown>(url, payload, headers);

    if (response.ok && response.data !== undefined) {
      const cuerpo = (response.data && typeof response.data === 'object'
        ? response.data
        : {}) as Record<string, unknown>;
      const inner =
        cuerpo.data && typeof cuerpo.data === 'object'
          ? (cuerpo.data as Record<string, unknown>)
          : cuerpo;
      const empleadoRaw =
        inner.empleado && typeof inner.empleado === 'object' ? inner.empleado : inner;

      return normalizarEmpleado({
        idEmpleado,
        ...payload,
        ...(empleadoRaw && typeof empleadoRaw === 'object' ? empleadoRaw : {}),
      });
    }

    const mensajeDefecto =
      response.status === 404
        ? 'El empleado ya no existe o fue eliminado.'
        : response.status === 409
          ? 'El correo o número de empleado ya está asignado a otro registro.'
          : response.status === 400
            ? 'Los datos actualizados del empleado son inválidos.'
            : 'No se pudo actualizar al empleado.';

    throw new HttpError(
      response.status,
      extraerMensajeApi(response.data, mensajeDefecto),
      response.data
    );
  } catch (error: unknown) {
    if (error instanceof HttpError || error instanceof NetworkError) {
      throw error;
    }
    throw new NetworkError('Fallo de conexión al actualizar al empleado. Reintentar');
  }
}
