import { HttpError, HttpResponse, IHttpClient } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import { EmpleadosService } from '../services/EmpleadosService';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`[FALLO] Falló la prueba de Empleados: ${message}`);
  }
}

class MockStorage implements ISecureStorage {
  constructor(private token: string | null = 'jwt-empleados-test') {}
  async guardarToken(token: string): Promise<void> {
    this.token = token;
  }
  async obtenerToken(): Promise<string | null> {
    return this.token;
  }
  async eliminarToken(): Promise<void> {
    this.token = null;
  }
}

class SpyEmpleadosHttpClient implements IHttpClient {
  requests: Array<{
    method: 'GET' | 'POST' | 'PUT' | 'PATCH';
    url: string;
    body?: unknown;
    headers?: Record<string, string>;
  }> = [];

  getResponse?: (url: string) => HttpResponse<any>;
  postResponse?: (url: string, body?: unknown) => HttpResponse<any>;
  putResponse?: (url: string, body?: unknown) => HttpResponse<any>;
  patchResponse?: (url: string, body?: unknown) => HttpResponse<any>;

  async get<T>(url: string, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    this.requests.push({ method: 'GET', url, headers });
    if (this.getResponse) return this.getResponse(url);
    return { status: 200, ok: true, data: { status: 'success', data: [] } as unknown as T };
  }

  async post<T>(url: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    this.requests.push({ method: 'POST', url, body, headers });
    if (this.postResponse) return this.postResponse(url, body);
    return { status: 201, ok: true, data: { status: 'success', data: body } as unknown as T };
  }

  async put<T>(url: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    this.requests.push({ method: 'PUT', url, body, headers });
    if (this.putResponse) return this.putResponse(url, body);
    return { status: 200, ok: true, data: { status: 'success', data: body } as unknown as T };
  }

  async patch<T>(url: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    this.requests.push({ method: 'PATCH', url, body, headers });
    if (this.patchResponse) return this.patchResponse(url, body);
    return { status: 200, ok: true, data: { status: 'success', message: 'Desactivado' } as unknown as T };
  }
}

export async function correrPruebasEmpleados(): Promise<void> {
  console.log('=== INICIANDO PRUEBAS UNITARIAS CQRS DE EMPLEADOS ===\n');

  const baseUrl = 'http://127.0.0.1:3000';
  const storage = new MockStorage();

  // Prueba 1: GET /api/empleados y GET /api/empleados/buscar con filtros combinables
  {
    const http = new SpyEmpleadosHttpClient();
    http.getResponse = () => ({
      status: 200,
      ok: true,
      data: {
        status: 'success',
        data: [
          {
            idEmpleado: 'emp-1',
            nombre: 'Ana López',
            correo: 'ana@empresa.com',
            numeroEmpleado: 'emp-001',
            departamento: 'Ingeniería',
            cargo: 'Tech Lead',
            activo: true,
            licenciasAsignadas: 2,
          },
        ],
      },
    });
    const service = new EmpleadosService(http, storage, baseUrl);

    const sinFiltros = await service.listarEmpleados();
    assert(http.requests[0].url === `${baseUrl}/api/empleados`, 'Sin filtros debe consultar GET /api/empleados');
    assert(http.requests[0].headers?.Authorization === 'Bearer jwt-empleados-test', 'Debe incluir Bearer token');
    assert(sinFiltros.length === 1 && sinFiltros[0].numeroEmpleado === 'EMP-001', 'Debe normalizar empleado');
    assert(sinFiltros[0].licenciasAsignadas === 2, 'Debe mapear licenciasAsignadas');

    await service.listarEmpleados({
      busqueda: 'Ana',
      departamento: 'Ingeniería',
      activo: true,
    });
    const urlBuscar = http.requests[1].url;
    assert(urlBuscar.includes('/api/empleados/buscar?'), 'Con filtros debe consultar GET /api/empleados/buscar');
    assert(urlBuscar.includes('busqueda=Ana'), 'Debe incluir query param busqueda');
    assert(urlBuscar.includes('departamento=Ingenier'), 'Debe incluir query param departamento');
    assert(urlBuscar.includes('activo=true'), 'Debe incluir query param activo=true');
    console.log('[OK] Prueba 1 (Listar y Buscar Empleados): Endpoints y query params verificados');
  }

  // Prueba 2: POST /api/empleados normaliza numeroEmpleado a MAYÚSCULAS y respeta confirmación real del correo (SENT vs FAILED vs SKIPPED)
  {
    const http = new SpyEmpleadosHttpClient();
    http.postResponse = (_url, body) => ({
      status: 201,
      ok: true,
      data: {
        status: 'success',
        message: 'Empleado registrado',
        data: {
          idEmpleado: 'emp-new',
          ...(body as Record<string, unknown>),
          activo: true,
          licenciasAsignadas: 0,
          correoStatus: 'SENT',
        },
      },
    });
    const service = new EmpleadosService(http, storage, baseUrl);

    const resultadoSent = await service.crearEmpleado({
      nombre: '  Sofía Ramírez  ',
      correo: '  SOFIA.RAMIREZ@Empresa.COM  ',
      numeroEmpleado: '  emp-042  ',
      departamento: '  Producto  ',
      cargo: '  Product Manager  ',
      enviarCorreoBienvenida: true,
    });

    assert(http.requests.length === 1, 'No debe llamar manualmente a /api/notificaciones/bienvenida');
    assert(http.requests[0].url === `${baseUrl}/api/empleados`, 'Debe enviar POST /api/empleados');
    const body = http.requests[0].body as Record<string, unknown>;
    assert(body.numeroEmpleado === 'EMP-042', 'numeroEmpleado debe normalizarse a MAYÚSCULAS sin espacios');
    assert(body.correo === 'sofia.ramirez@empresa.com', 'correo debe normalizarse a minúsculas sin espacios');
    assert(body.enviarCorreoBienvenida === true, 'El payload debe incluir enviarCorreoBienvenida: true');
    assert(resultadoSent.correoStatus === 'SENT', 'Debe detectar correoStatus SENT');
    assert(resultadoSent.correoBienvenidaEnviado === true, 'Debe confirmar correo enviado solo si backend responde SENT');
    assert(resultadoSent.mensaje === 'Empleado registrado y correo enviado', 'Debe mostrar confirmación exacta de correo enviado');

    // Caso FAILED: el servidor creó el empleado pero reportó fallo SMTP
    http.postResponse = (_url, b) => ({
      status: 201,
      ok: true,
      data: {
        status: 'success',
        data: { idEmpleado: 'emp-fail', ...(b as Record<string, unknown>), correoStatus: 'FAILED' },
      },
    });
    const resultadoFailed = await service.crearEmpleado({
      nombre: 'Luis Mora',
      correo: 'luis@empresa.com',
      numeroEmpleado: 'emp-043',
      departamento: 'TI',
      cargo: 'Soporte',
      enviarCorreoBienvenida: true,
    });
    assert(resultadoFailed.correoStatus === 'FAILED', 'Debe detectar correoStatus FAILED');
    assert(resultadoFailed.correoBienvenidaEnviado === false, 'FAILED no debe reportar correo enviado');
    assert(!resultadoFailed.mensaje.toLowerCase().includes('correo enviado'), 'FAILED nunca debe decir "Correo enviado"');

    // Caso SKIPPED o sin confirmación explícita del servidor: nunca optimista
    http.postResponse = (_url, b) => ({
      status: 201,
      ok: true,
      data: {
        status: 'success',
        data: { idEmpleado: 'emp-skip', ...(b as Record<string, unknown>), correoStatus: 'SKIPPED' },
      },
    });
    const resultadoSkipped = await service.crearEmpleado({
      nombre: 'Elena Cruz',
      correo: 'elena@empresa.com',
      numeroEmpleado: 'emp-044',
      departamento: 'TI',
      cargo: 'QA',
      enviarCorreoBienvenida: true,
    });
    assert(resultadoSkipped.correoStatus === 'SKIPPED', 'Debe detectar correoStatus SKIPPED');
    assert(resultadoSkipped.correoBienvenidaEnviado === false, 'SKIPPED no debe reportar correo enviado');
    assert(!resultadoSkipped.mensaje.toLowerCase().includes('correo enviado'), 'SKIPPED nunca debe decir "Correo enviado"');

    console.log('[OK] Prueba 2 (Alta de Empleado + Confirmación Real SMTP): SENT, FAILED y SKIPPED verificados');
  }

  // Prueba 3: PUT /api/empleados/:id normaliza numeroEmpleado a MAYÚSCULAS y maneja 409 / 404
  {
    const http = new SpyEmpleadosHttpClient();
    http.putResponse = (_url, body) => ({
      status: 200,
      ok: true,
      data: { status: 'success', data: { idEmpleado: 'emp-1', ...(body as Record<string, unknown>) } },
    });
    const service = new EmpleadosService(http, storage, baseUrl);

    const editado = await service.actualizarEmpleado('emp-1', {
      nombre: 'Ana María López',
      correo: '  ANA.MARIA@Empresa.com ',
      numeroEmpleado: '  emp-099  ',
      departamento: 'Tecnología',
      cargo: 'Staff Engineer',
    });

    const putReq = http.requests[0];
    assert(putReq.method === 'PUT' && putReq.url === `${baseUrl}/api/empleados/emp-1`, 'Debe usar PUT /api/empleados/:id');
    assert((putReq.body as Record<string, unknown>).numeroEmpleado === 'EMP-099', 'PUT debe normalizar numeroEmpleado a MAYÚSCULAS');
    assert((putReq.body as Record<string, unknown>).correo === 'ana.maria@empresa.com', 'PUT debe normalizar correo a minúsculas');
    assert(editado.numeroEmpleado === 'EMP-099', 'Empleado editado debe reflejar numeroEmpleado normalizado');

    // Error 409 en PUT
    http.putResponse = () => ({
      status: 409,
      ok: false,
      data: { status: 'error', message: 'El correo ya está registrado por otro empleado.' },
    });
    let err409: HttpError | null = null;
    try {
      await service.actualizarEmpleado('emp-1', {
        nombre: 'Ana',
        correo: 'duplicado@empresa.com',
        numeroEmpleado: 'EMP-099',
        departamento: 'TI',
        cargo: 'Dev',
      });
    } catch (err) {
      if (err instanceof HttpError) err409 = err;
    }
    assert(err409?.status === 409, 'PUT debe propagar HttpError 409');
    console.log('[OK] Prueba 3 (Edición PUT): Normalización a MAYÚSCULAS y manejo de 409 verificados');
  }

  // Prueba 4: PATCH /api/empleados/:id/desactivar - Bloqueo 409 por licencias activas
  {
    const http = new SpyEmpleadosHttpClient();
    http.patchResponse = () => ({
      status: 409,
      ok: false,
      data: {
        status: 'error',
        message: 'No se puede desactivar al empleado porque aún tiene licencias activas asignadas.',
      },
    });
    const service = new EmpleadosService(http, storage, baseUrl);

    let err409: HttpError | null = null;
    try {
      await service.desactivarEmpleado('emp-1');
    } catch (err) {
      if (err instanceof HttpError) err409 = err;
    }

    assert(http.requests[0].method === 'PATCH', 'Debe usar PATCH');
    assert(
      http.requests[0].url === `${baseUrl}/api/empleados/emp-1/desactivar`,
      'Debe consultar PATCH /api/empleados/:id/desactivar'
    );
    assert(err409 !== null && err409.status === 409, 'Debe lanzar HttpError 409 ante licencias activas');
    assert(
      Boolean(err409?.message.toLowerCase().includes('licencias activas')),
      'El mensaje de bloqueo 409 debe explicar las licencias activas'
    );
    console.log('[OK] Prueba 4 (Desactivar PATCH 409): Bloqueo por licencias activas verificado\n');
  }

  console.log('[EXITO] TODAS LAS PRUEBAS CQRS DE EMPLEADOS PASARON AL 100%');
}
