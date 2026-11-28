import { HttpError, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import {
  Empleado,
  extraerMensajeApi,
  FiltrosEmpleados,
  normalizarEmpleado,
} from '../models/types';

/**
 * CQRS - Query para listar y buscar empleados.
 * - Sin filtros activos consulta GET /api/empleados.
 * - Con filtros combinables (busqueda, departamento, activo) consulta GET /api/empleados/buscar.
 */
export async function ejecutarListarEmpleadosQuery(
  httpClient: IHttpClient,
  secureStorage: ISecureStorage,
  baseUrl: string,
  filtros?: FiltrosEmpleados
): Promise<Empleado[]> {
  const token = await secureStorage.obtenerToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const params = new URLSearchParams();
  const busqueda = filtros?.busqueda?.trim();
  const departamento = filtros?.departamento?.trim();

  if (busqueda) {
    params.append('busqueda', busqueda);
  }
  if (departamento) {
    params.append('departamento', departamento);
  }
  if (typeof filtros?.activo === 'boolean') {
    params.append('activo', String(filtros.activo));
  }

  const tieneFiltros = params.toString().length > 0;
  const ruta = tieneFiltros
    ? `/api/empleados/buscar?${params.toString()}`
    : '/api/empleados';
  const url = `${baseUrl.replace(/\/$/, '')}${ruta}`;

  try {
    const response = await httpClient.get<unknown>(url, headers);

    if (!response.ok || response.data === undefined) {
      throw new HttpError(
        response.status,
        extraerMensajeApi(response.data, 'No se pudo obtener el listado de empleados.'),
        response.data
      );
    }

    const cuerpo = response.data as Record<string, unknown>;
    const rawList = Array.isArray(response.data)
      ? response.data
      : Array.isArray(cuerpo?.data)
        ? cuerpo.data
        : cuerpo?.data && typeof cuerpo.data === 'object' && Array.isArray((cuerpo.data as Record<string, unknown>).empleados)
          ? ((cuerpo.data as Record<string, unknown>).empleados as unknown[])
          : Array.isArray(cuerpo?.empleados)
            ? cuerpo.empleados
            : [];

    return rawList.map((item) => normalizarEmpleado(item));
  } catch (error: unknown) {
    if (error instanceof HttpError || error instanceof NetworkError) {
      throw error;
    }
    throw new NetworkError('Fallo de conexión al cargar empleados. Reintentar');
  }
}
