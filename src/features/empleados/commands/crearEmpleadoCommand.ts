import { HttpError, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import {
  CrearEmpleadoDTO,
  EstadoCorreoBienvenida,
  extraerMensajeApi,
  normalizarCorreoEmpleado,
  normalizarEmpleado,
  normalizarNumeroEmpleado,
  ResultadoCrearEmpleado,
} from '../models/types';

function interpretarEstadoTexto(valor: unknown): EstadoCorreoBienvenida | null {
  if (typeof valor !== 'string') return null;
  const norm = valor.trim().toUpperCase();
  if (norm === 'SENT' || norm === 'ENVIADO') return 'SENT';
  if (norm === 'FAILED' || norm === 'FALLIDO' || norm === 'ERROR') return 'FAILED';
  if (norm === 'SKIPPED' || norm === 'OMITIDO') return 'SKIPPED';
  return null;
}

/**
 * Evalúa estrictamente la confirmación real devuelta por el servidor en POST /api/empleados (201).
 * REGLA CRÍTICA: Nunca asume que el correo fue enviado de forma optimista; solo retorna
 * correoStatus === 'SENT' (correoBienvenidaEnviado: true) cuando el backend lo confirma explícitamente.
 */
export function resolverEstadoCorreoServidor(
  responseData: unknown,
  enviarCorreoBienvenida: boolean
): { readonly correoStatus: EstadoCorreoBienvenida; readonly correoBienvenidaEnviado: boolean } {
  if (!enviarCorreoBienvenida) {
    return { correoStatus: 'NO_SOLICITADO', correoBienvenidaEnviado: false };
  }

  const cuerpo = (responseData && typeof responseData === 'object'
    ? responseData
    : {}) as Record<string, unknown>;
  const inner =
    cuerpo.data && typeof cuerpo.data === 'object'
      ? (cuerpo.data as Record<string, unknown>)
      : {};
  const correoInner =
    inner.correo && typeof inner.correo === 'object'
      ? (inner.correo as Record<string, unknown>)
      : {};
  const notifInner =
    inner.notificacion && typeof inner.notificacion === 'object'
      ? (inner.notificacion as Record<string, unknown>)
      : {};
  const notifCuerpo =
    cuerpo.notificacion && typeof cuerpo.notificacion === 'object'
      ? (cuerpo.notificacion as Record<string, unknown>)
      : {};

  // 1) Estados explícitos tipo enum: SENT / FAILED / SKIPPED
  const candidatosEstado = [
    inner.correoStatus,
    cuerpo.correoStatus,
    inner.estadoCorreo,
    cuerpo.estadoCorreo,
    inner.correoBienvenidaStatus,
    cuerpo.correoBienvenidaStatus,
    inner.emailStatus,
    cuerpo.emailStatus,
    correoInner.status,
    notifInner.status,
    notifCuerpo.status,
  ];

  for (const candidato of candidatosEstado) {
    const estado = interpretarEstadoTexto(candidato);
    if (estado) {
      return { correoStatus: estado, correoBienvenidaEnviado: estado === 'SENT' };
    }
  }

  // 2) Banderas booleanas explícitas del backend
  const candidatosBool = [
    inner.correoEnviado,
    cuerpo.correoEnviado,
    inner.correoBienvenidaEnviado,
    cuerpo.correoBienvenidaEnviado,
    inner.correoNotificado,
    cuerpo.correoNotificado,
    inner.notificacionEnviada,
    cuerpo.notificacionEnviada,
    notifInner.enviado,
    notifCuerpo.enviado,
  ];

  for (const candidato of candidatosBool) {
    if (typeof candidato === 'boolean') {
      return {
        correoStatus: candidato ? 'SENT' : 'FAILED',
        correoBienvenidaEnviado: candidato,
      };
    }
  }

  // 3) Confirmación explícita en el mensaje del servidor (nunca coincidir con frases negativas)
  const mensajeServidor = extraerMensajeApi(responseData, '');
  if (mensajeServidor) {
    const esNegativo = /(\bno\b|fall[oó]|error|omitid|skipped|failed|pendiente)/i.test(mensajeServidor);
    const confirmaEnvio = /(correo.*enviado|bienvenida.*enviado)/i.test(mensajeServidor);
    if (confirmaEnvio && !esNegativo) {
      return { correoStatus: 'SENT', correoBienvenidaEnviado: true };
    }
    if (esNegativo && /(correo|bienvenida|smtp|email)/i.test(mensajeServidor)) {
      return { correoStatus: 'FAILED', correoBienvenidaEnviado: false };
    }
  }

  // 4) Sin confirmación explícita del servidor -> nunca dar por hecho el envío
  return { correoStatus: 'SKIPPED', correoBienvenidaEnviado: false };
}

/**
 * CQRS - Command para dar de alta un empleado (POST /api/empleados).
 * - Normaliza siempre numeroEmpleado a MAYÚSCULAS sin espacios externos y correo a minúsculas.
 * - Incluye enviarCorreoBienvenida en el body para que el backend despache el correo SMTP
 *   automáticamente sin llamar a /api/notificaciones/bienvenida.
 * - Verifica estrictamente en la respuesta 201 si el servidor confirmó el envío del correo.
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

      const { correoStatus, correoBienvenidaEnviado } = resolverEstadoCorreoServidor(
        response.data,
        enviarCorreoBienvenida
      );

      let mensaje: string;
      if (correoBienvenidaEnviado) {
        mensaje = 'Empleado registrado y correo enviado';
      } else if (enviarCorreoBienvenida) {
        mensaje =
          correoStatus === 'FAILED'
            ? 'Empleado registrado, pero el correo de bienvenida no pudo enviarse.'
            : 'Empleado registrado, pero el correo de bienvenida fue omitido y no se envió.';
      } else {
        mensaje = `Empleado ${empleado.nombre} registrado correctamente.`;
      }

      return {
        empleado,
        correoBienvenidaEnviado,
        correoStatus,
        mensaje,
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
