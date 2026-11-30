import { HttpError, HttpResponse, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import { ejecutarLoginCommand } from '../commands/loginCommand';
import {
  ejecutarLogoutCommand,
  ejecutarLogoutLocalCommand,
  MENSAJE_LOGOUT_GLOBAL_EXITOSO,
} from '../commands/logoutCommand';
import { LoginCredentials } from '../models/types';
import { ejecutarValidarSesionQuery } from '../queries/validarSesionQuery';
import { AuthService } from '../services/AuthService';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`[FALLO] Falló la prueba: ${message}`);
  }
}

/**
 * Mock de almacenamiento seguro en memoria para pruebas desacopladas (DIP)
 */
class MockSecureStorage implements ISecureStorage {
  private token: string | null = null;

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

/**
 * Mock de cliente HTTP programable para pruebas deterministas
 */
class MockHttpClient implements IHttpClient {
  getHandler?: (url: string, headers?: Record<string, string>) => Promise<HttpResponse<any>>;
  postHandler?: (url: string, body?: unknown, headers?: Record<string, string>) => Promise<HttpResponse<any>>;
  putHandler?: (url: string, body?: unknown, headers?: Record<string, string>) => Promise<HttpResponse<any>>;
  patchHandler?: (url: string, body?: unknown, headers?: Record<string, string>) => Promise<HttpResponse<any>>;

  async get<T>(url: string, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    if (!this.getHandler) throw new Error('getHandler no configurado');
    return this.getHandler(url, headers);
  }

  async post<T>(url: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    if (!this.postHandler) throw new Error('postHandler no configurado');
    return this.postHandler(url, body, headers);
  }

  async put<T>(url: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    if (!this.putHandler) throw new Error('putHandler no configurado');
    return this.putHandler(url, body, headers);
  }

  async patch<T>(url: string, body?: unknown, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    if (!this.patchHandler) throw new Error('patchHandler no configurado');
    return this.patchHandler(url, body, headers);
  }
}

export async function correrPruebasIntegracionAuth(): Promise<void> {
  console.log('=== INICIANDO PRUEBAS UNITARIAS DE CQRS Y SERVICIOS AUTH ===\n');

  const baseUrl = 'http://127.0.0.1:3000';
  const usuarioDePrueba = { idUsuario: 'u-1', nombre: 'Test', correo: 'test@mail.com' };

  // ==========================================
  // PRUEBA 1: LoginCommand - Éxito 200
  // ==========================================
  {
    const storage = new MockSecureStorage();
    const httpClient = new MockHttpClient();
    httpClient.postHandler = async (url) => {
      assert(url.includes('/api/auth/login'), 'URL incorrecta para login');
      return {
        status: 200,
        ok: true,
        data: {
          status: 'success',
          message: 'Inicio de sesión exitoso',
          data: { token: 'jwt-token-valido-123', user: usuarioDePrueba },
        },
      };
    };

    const credentials: LoginCredentials = {
      correo: 'admin@assetops.com',
      password: 'admin-password',
    };

    const token = await ejecutarLoginCommand(credentials, httpClient, storage, baseUrl);
    assert(token === 'jwt-token-valido-123', 'El token devuelto debe coincidir');
    const tokenGuardado = await storage.obtenerToken();
    assert(tokenGuardado === 'jwt-token-valido-123', 'El token debe guardarse en ISecureStorage');
    console.log('[OK] Prueba 1 (LoginCommand 200 OK): Token persistido correctamente en storage');
  }

  // ==========================================
  // PRUEBA 2: LoginCommand - Error 400 (Datos faltantes o formato)
  // ==========================================
  {
    const storage = new MockSecureStorage();
    const httpClient = new MockHttpClient();
    httpClient.postHandler = async () => ({
      status: 400,
      ok: false,
      data: { status: 'error', message: 'Datos de inicio de sesión inválidos' },
    });

    let capturado: HttpError | null = null;
    try {
      await ejecutarLoginCommand({ correo: 'bad', password: '' }, httpClient, storage, baseUrl);
    } catch (err) {
      if (err instanceof HttpError) capturado = err;
    }

    assert(capturado !== null, 'Debe lanzar HttpError ante 400');
    assert(capturado?.status === 400, 'El status debe ser 400');
    assert(capturado?.message === 'Datos de inicio de sesión inválidos', 'El mensaje debe coincidir');
    console.log('[OK] Prueba 2 (LoginCommand 400 Bad Request): Rechaza y mapea mensaje esperado');
  }

  // ==========================================
  // PRUEBA 3: LoginCommand - Error 401 (Credenciales incorrectas)
  // ==========================================
  {
    const storage = new MockSecureStorage();
    const httpClient = new MockHttpClient();
    httpClient.postHandler = async () => ({
      status: 401,
      ok: false,
      data: { status: 'error', message: 'Credenciales inválidas o cuenta deshabilitada' },
    });

    let capturado: HttpError | null = null;
    try {
      await ejecutarLoginCommand({ correo: 'user@test.com', password: 'bad' }, httpClient, storage, baseUrl);
    } catch (err) {
      if (err instanceof HttpError) capturado = err;
    }

    assert(capturado !== null, 'Debe lanzar HttpError ante 401');
    assert(capturado?.status === 401, 'El status debe ser 401');
    assert(capturado?.message === 'Credenciales incorrectas', 'La app debe mostrar el mensaje de credenciales');
    console.log('[OK] Prueba 3 (LoginCommand 401): Muestra "Credenciales incorrectas"');
  }

  // ==========================================
  // PRUEBA 4: ValidarSesionQuery - Éxito 200
  // ==========================================
  {
    const storage = new MockSecureStorage();
    await storage.guardarToken('jwt-existente');
    const httpClient = new MockHttpClient();

    httpClient.getHandler = async (url, headers) => {
      assert(url.endsWith('/api/auth/session'), 'URL incorrecta para consultar sesión');
      assert(headers?.Authorization === 'Bearer jwt-existente', 'Debe incluir header Authorization Bearer');
      return {
        status: 200,
        ok: true,
        data: {
          status: 'success',
          message: 'Sesión activa verificada',
          data: { idUsuario: 'user-001', nombre: 'Diana Administradora', correo: 'diana@assetops.com' },
        },
      };
    };

    const usuario = await ejecutarValidarSesionQuery(httpClient, storage, baseUrl);
    assert(usuario !== null, 'Debe retornar los datos del usuario');
    assert(usuario?.idUsuario === 'user-001', 'idUsuario debe coincidir');
    assert(usuario?.nombre === 'Diana Administradora', 'Nombre debe coincidir');
    console.log('[OK] Prueba 4 (ValidarSesionQuery 200 OK): Sesión recuperada exitosamente');
  }

  // ==========================================
  // PRUEBA 5: ValidarSesionQuery - 401 Unauthorized (Token expirado/revocado)
  // ==========================================
  {
    const storage = new MockSecureStorage();
    await storage.guardarToken('jwt-expirado');
    const httpClient = new MockHttpClient();

    httpClient.getHandler = async () => ({
      status: 401,
      ok: false,
      data: { status: 'error', message: 'Sesión expirada' },
    });

    const usuario = await ejecutarValidarSesionQuery(httpClient, storage, baseUrl);
    assert(usuario === null, 'Debe retornar null ante 401');
    const tokenRestante = await storage.obtenerToken();
    assert(tokenRestante === null, 'REGLA: Ante 401 el token DEBE ser eliminado del storage');
    console.log('[OK] Prueba 5 (ValidarSesionQuery 401): Token eliminado del storage y redirige a login');
  }

  // ==========================================
  // PRUEBA 6: ValidarSesionQuery - Fallo de red (Servidor caído / Sin conexión)
  // ==========================================
  {
    const storage = new MockSecureStorage();
    await storage.guardarToken('jwt-guardado-offline');
    const httpClient = new MockHttpClient();

    httpClient.getHandler = async () => {
      throw new NetworkError('Fallo de conexión. Reintentar');
    };

    let lanzoNetworkError = false;
    try {
      await ejecutarValidarSesionQuery(httpClient, storage, baseUrl);
    } catch (err) {
      if (err instanceof NetworkError) lanzoNetworkError = true;
    }

    assert(lanzoNetworkError, 'Debe propagar NetworkError ante desconexión');
    const tokenConservado = await storage.obtenerToken();
    assert(
      tokenConservado === 'jwt-guardado-offline',
      'REGLA CRÍTICA: Ante error de red el token se CONSERVA en storage para reintentar'
    );
    httpClient.getHandler = async (_url, headers) => {
      assert(headers?.Authorization === 'Bearer jwt-guardado-offline', 'Debe reutilizar el token');
      return {
        status: 200,
        ok: true,
        data: { status: 'success', message: 'Sesión activa verificada', data: usuarioDePrueba },
      };
    };
    const usuario = await ejecutarValidarSesionQuery(httpClient, storage, baseUrl);
    assert(usuario?.idUsuario === 'u-1', 'Debe recuperar la sesión al reintentar');
    console.log('[OK] Prueba 6 (ValidarSesionQuery): Recupera la sesión cuando vuelve la conexión');
  }

  // ==========================================
  // PRUEBA 7: LogoutCommand Global - Éxito 200
  // ==========================================
  {
    const storage = new MockSecureStorage();
    await storage.guardarToken('jwt-activo');
    const httpClient = new MockHttpClient();
    let urlLlamada = '';
    let authHeader = '';

    httpClient.postHandler = async (url, _body, headers) => {
      urlLlamada = url;
      authHeader = headers?.Authorization ?? '';
      return {
        status: 200,
        ok: true,
        data: { status: 'success', message: 'Sesión revocada en todos los dispositivos' },
      };
    };

    const res = await ejecutarLogoutCommand(httpClient, storage, baseUrl);
    assert(urlLlamada.endsWith('/api/auth/logout-global'), 'Debe llamar a POST /api/auth/logout-global');
    assert(authHeader === 'Bearer jwt-activo', 'Debe enviar cabecera Authorization Bearer');
    assert(res.revocadoEnServidor === true, 'Debe confirmar revocación en servidor');
    assert(
      res.mensaje === MENSAJE_LOGOUT_GLOBAL_EXITOSO,
      'Con 200 OK debe retornar el mensaje exacto "Sesión cerrada en todos los dispositivos"'
    );
    const token = await storage.obtenerToken();
    assert(token === null, 'El token debe ser null tras logout global 200');
    console.log('[OK] Prueba 7 (LogoutCommand Global 200 OK): Revoca en servidor y confirma mensaje exacto');
  }

  // ==========================================
  // PRUEBA 7B: LogoutCommand Global - Fallo de red / 500 NO oculta error
  // ==========================================
  {
    const storage = new MockSecureStorage();
    await storage.guardarToken('jwt-activo-error');
    const httpClient = new MockHttpClient();

    httpClient.postHandler = async () => {
      throw new NetworkError('Timeout al contactar servidor');
    };

    let errorRed: NetworkError | null = null;
    try {
      await ejecutarLogoutCommand(httpClient, storage, baseUrl);
    } catch (err) {
      if (err instanceof NetworkError) errorRed = err;
    }

    assert(errorRed !== null, 'Debe propagar NetworkError si falla logout-global');
    assert(
      (await storage.obtenerToken()) === 'jwt-activo-error',
      'No debe borrar el token silenciosamente antes del aviso/confirmación local'
    );

    // HTTP 500
    httpClient.postHandler = async () => ({
      status: 500,
      ok: false,
      data: { status: 'error', message: 'Error interno al incrementar versionSesion' },
    });

    let error500: HttpError | null = null;
    try {
      await ejecutarLogoutCommand(httpClient, storage, baseUrl);
    } catch (err) {
      if (err instanceof HttpError) error500 = err;
    }
    assert(error500?.status === 500, 'Debe propagar HttpError 500 si falla logout-global');
    assert(
      (await storage.obtenerToken()) === 'jwt-activo-error',
      'Ante HTTP 500 conserva el token hasta confirmación explícita del usuario'
    );

    // Confirmación local explícita
    await ejecutarLogoutLocalCommand(storage);
    assert((await storage.obtenerToken()) === null, 'Logout local explícito debe limpiar el token');
    console.log('[OK] Prueba 7B (LogoutCommand Global Error + Fallback Local): Propaga fallo y respeta confirmación local');
  }

  // ==========================================
  // PRUEBA 8: AuthService (Orquestador integrado)
  // ==========================================
  {
    const storage = new MockSecureStorage();
    const httpClient = new MockHttpClient();

    httpClient.postHandler = async (url) => {
      if (url.endsWith('/api/auth/logout-global')) {
        return {
          status: 200,
          ok: true,
          data: { status: 'success', message: 'Sesión cerrada globalmente' },
        };
      }
      return {
        status: 200,
        ok: true,
        data: {
          status: 'success',
          message: 'Inicio de sesión exitoso',
          data: { token: 'token-orquestador', user: usuarioDePrueba },
        },
      };
    };

    httpClient.getHandler = async () => ({
      status: 200,
      ok: true,
      data: { status: 'success', message: 'Sesión activa verificada', data: usuarioDePrueba },
    });

    const authService = new AuthService(httpClient, storage, baseUrl);

    await authService.login({ correo: 'test@mail.com', password: '123' });
    const token = await authService.obtenerTokenActual();
    assert(token === 'token-orquestador', 'AuthService.login debe persistir el token');

    const user = await authService.validarSesion();
    assert(user?.idUsuario === 'u-1', 'AuthService.validarSesion debe recuperar el usuario');

    const logoutRes = await authService.logout();
    assert(logoutRes.revocadoEnServidor === true, 'AuthService.logout debe revocar globalmente');
    const tokenPostLogout = await authService.obtenerTokenActual();
    assert(tokenPostLogout === null, 'AuthService.logout debe limpiar el token');
    const sesionAlReabrir = await authService.validarSesion();
    assert(sesionAlReabrir === null, 'La app debe seguir sin sesión al volver a abrir');
    console.log('[OK] Prueba 8 (AuthService Integrado): Flujo completo de orquestación verificado\n');
  }

  // PRUEBA 9: La API respondió con error; el token sigue disponible para reintentar.
  {
    const storage = new MockSecureStorage();
    await storage.guardarToken('jwt-activo');
    const httpClient = new MockHttpClient();
    httpClient.getHandler = async () => ({
      status: 500,
      ok: false,
      data: { status: 'error', message: 'Error interno del servidor' },
    });

    let capturado: HttpError | null = null;
    try {
      await ejecutarValidarSesionQuery(httpClient, storage, baseUrl);
    } catch (error) {
      if (error instanceof HttpError) capturado = error;
    }
    assert(capturado?.status === 500, 'La falla de la API debe conservar el código HTTP');
    assert(capturado?.message === 'Error interno del servidor', 'Debe conservar el mensaje de la API');
    assert((await storage.obtenerToken()) === 'jwt-activo', 'El token debe conservarse');
    console.log('[OK] Prueba 9 (ValidarSesionQuery 500): Conserva el mensaje de la API y el token');
  }

  console.log('[EXITO] TODAS LAS PRUEBAS UNITARIAS DE CQRS, SOLID Y CASOS DE USO PASARON AL 100%');
}
