/**
 * Capa Model (M - Dominio y Contratos de Empleados)
 * Aplica SRP e ISP: define DTOs, entidades, helpers de normalización e interfaces segregadas
 * para consultas (Query) y comandos (Command).
 */

export interface Empleado {
  readonly idEmpleado: string;
  readonly nombre: string;
  readonly correo: string;
  readonly numeroEmpleado: string;
  readonly departamento: string;
  readonly cargo: string;
  readonly activo: boolean;
  readonly licenciasAsignadas: number;
  readonly creadoEn?: string;
}

export type FiltroActivoEmpleado = 'todos' | 'activos' | 'inactivos';

export interface FiltrosEmpleados {
  readonly busqueda?: string;
  readonly departamento?: string;
  readonly activo?: boolean;
}

export interface CrearEmpleadoDTO {
  readonly nombre: string;
  readonly correo: string;
  readonly numeroEmpleado: string;
  readonly departamento: string;
  readonly cargo: string;
  readonly enviarCorreoBienvenida?: boolean;
}

export interface ActualizarEmpleadoDTO {
  readonly nombre: string;
  readonly correo: string;
  readonly numeroEmpleado: string;
  readonly departamento: string;
  readonly cargo: string;
}

export type EstadoCorreoBienvenida = 'SENT' | 'FAILED' | 'SKIPPED' | 'NO_SOLICITADO';

export interface ResultadoCrearEmpleado {
  readonly empleado: Empleado;
  readonly correoBienvenidaEnviado: boolean;
  readonly correoStatus: EstadoCorreoBienvenida;
  readonly mensaje: string;
}

export interface ResultadoDesactivarEmpleado {
  readonly empleado?: Empleado;
  readonly mensaje: string;
}

export type ErroresCamposEmpleado = Partial<
  Record<'nombre' | 'correo' | 'numeroEmpleado' | 'departamento' | 'cargo', string>
>;

/**
 * ISP: Interfaz segregada para lectura/consultas de empleados (CQRS Query).
 */
export interface IEmpleadosQueryService {
  listarEmpleados(filtros?: FiltrosEmpleados): Promise<Empleado[]>;
}

/**
 * ISP: Interfaz segregada para escrituras/mutaciones de empleados (CQRS Command).
 */
export interface IEmpleadosCommandService {
  crearEmpleado(dto: CrearEmpleadoDTO): Promise<ResultadoCrearEmpleado>;
  actualizarEmpleado(idEmpleado: string, dto: ActualizarEmpleadoDTO): Promise<Empleado>;
  desactivarEmpleado(idEmpleado: string): Promise<ResultadoDesactivarEmpleado>;
}

/**
 * Contrato compuesto para inyección en ViewModels que requieren lectura y escritura.
 */
export interface IEmpleadosService extends IEmpleadosQueryService, IEmpleadosCommandService {}

/**
 * Regla crítica de PostgreSQL en inventarioBackend:
 * "numeroEmpleado" = upper(btrim("numeroEmpleado"))
 */
export function normalizarNumeroEmpleado(numeroEmpleado: string): string {
  return numeroEmpleado.trim().toUpperCase();
}

export function normalizarCorreoEmpleado(correo: string): string {
  return correo.trim().toLowerCase();
}

/**
 * Extrae el mensaje legible de cualquier respuesta de error del backend.
 */
export function extraerMensajeApi(data: unknown, porDefecto: string): string {
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (typeof obj.message === 'string' && obj.message.trim().length > 0) {
      return obj.message.trim();
    }
    if (typeof obj.mensaje === 'string' && obj.mensaje.trim().length > 0) {
      return obj.mensaje.trim();
    }
    if (typeof obj.error === 'string' && obj.error.trim().length > 0) {
      return obj.error.trim();
    }
  }
  return porDefecto;
}

/**
 * Normaliza cualquier objeto crudo de empleado proveniente del backend al modelo de dominio.
 */
export function normalizarEmpleado(raw: unknown): Empleado {
  const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const countObj =
    item._count && typeof item._count === 'object'
      ? (item._count as Record<string, unknown>)
      : undefined;

  const licenciasRaw =
    item.licenciasAsignadas ??
    item.totalLicenciasAsignadas ??
    item.licenciasActivas ??
    countObj?.asignaciones ??
    countObj?.asignacionesLicencia ??
    (Array.isArray(item.asignaciones) ? item.asignaciones.length : 0);

  const licenciasNum = Number(licenciasRaw);

  return {
    idEmpleado: String(item.idEmpleado ?? item.id ?? ''),
    nombre: String(item.nombre ?? '').trim(),
    correo: normalizarCorreoEmpleado(String(item.correo ?? '')),
    numeroEmpleado: normalizarNumeroEmpleado(String(item.numeroEmpleado ?? '')),
    departamento: String(item.departamento ?? '').trim(),
    cargo: String(item.cargo ?? '').trim(),
    activo: item.activo !== false,
    licenciasAsignadas: Number.isFinite(licenciasNum) && licenciasNum >= 0 ? licenciasNum : 0,
    creadoEn: typeof item.creadoEn === 'string' ? item.creadoEn : undefined,
  };
}
