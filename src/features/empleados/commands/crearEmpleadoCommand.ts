import { HttpError, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import {
  CrearEmpleadoDTO,
  extraerMensajeApi,
  normalizarCorreoEmpleado,
  normalizarEmpleado,
  normalizarNumeroEmpleado,
  ResultadoCrearEmpleado,
} from '../models/types';

/**
 * CQRS - Command para dar de alta un empleado (POST /api/empleados).
 * - Normaliza siempre numeroEmpleado a MAYÚSCULAS sin espacios externos y correo a minúsculas.
 * - Incluye enviarCorreoBienvenida en el body para que el backend despache el correo SMTP
 *   automáticamente sin llamar a /api/notificaciones/bienvenida.
 */
export async function ejecutarCrearEmpleadoCommand(
  dto: CrearEmpleadoDTO,
  httpClient: IHttpClient,
  secureStorage: ISecureStorage,
  baseUrl: string
): Promise<ResultadoCrearEmpleado> {
  const token = await secureStorage.obtenerToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const enviarCorreoBienvenida = Boolean(dto.enviarCorreoBienvenida);
  const payload = {
    nombre: dto.nombre.trim(),
    correo: normalizarCorreoEmpleado(dto.correo),
    numeroEmpleado: normalizarNumeroEmpleado(dto.numeroEmpleado),
    departamento: dto.departamento.trim(),
    cargo: dto.cargo.trim(),
    enviarCorreoBienvenida,
  };

  const url = `${baseUrl.replace(/\/$/, '')}/api/empleados`;

  try {
    const response = await httpClient.post<unknown>(url, payload, headers);

    if (response.ok && response.data !== undefined) {
      const cuerpo = (response.data && typeof response.data === 'object'
        ? response.data
        : {}) as Record<string, unknown>;
      const inner =
        cuerpo.data && typeof cuerpo.data === 'object'
          ? (cuerpo.data as Record<string, unknown>)
          : cuerpo;

      const empleadoRaw =
        inner.empleado && typeof inner.empleado === 'object'
          ? inner.empleado
          : cuerpo.empleado && typeof cuerpo.empleado === 'object'
            ? cuerpo.empleado
            : inner;

      const empleado = normalizarEmpleado({
        ...payload,
        ...(empleadoRaw && typeof empleadoRaw === 'object' ? empleadoRaw : {}),
      });

      const banderaCorreo =
        inner.correoBienvenidaEnviado ??
        cuerpo.correoBienvenidaEnviado ??
        inner.correoNotificado ??
        cuerpo.correoNotificado ??
        inner.notificacionEnviada ??
        cuerpo.notificacionEnviada;

      const correoBienvenidaEnviado =
        typeof banderaCorreo === 'boolean' ? banderaCorreo : enviarCorreoBienvenida;

      const mensajeBase = extraerMensajeApi(
        response.data,
        correoBienvenidaEnviado
          ? `Empleado ${empleado.nombre} registrado y correo de bienvenida enviado.`
          : `Empleado ${empleado.nombre} registrado correctamente.`
      );

      return {
        empleado,
        correoBienvenidaEnviado,
        mensaje: mensajeBase,
      };
    }

    const mensajeDefecto =
      response.status === 409
        ? 'Ya existe un empleado registrado con ese correo o número de empleado.'
        : response.status === 400
          ? 'Revisa los datos obligatorios del empleado.'
          : 'No se pudo registrar al empleado en el servidor.';

    throw new HttpError(
      response.status,
      extraerMensajeApi(response.data, mensajeDefecto),
      response.data
    );
  } catch (error: unknown) {
    if (error instanceof HttpError || error instanceof NetworkError) {
      throw error;
    }
    throw new NetworkError('Fallo de conexión al registrar al empleado. Reintentar');
  }
}
