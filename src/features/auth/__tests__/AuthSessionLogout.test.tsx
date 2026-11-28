import React from 'react';
import { describe, test, expect } from '@jest/globals';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HttpResponse, IHttpClient, NetworkError } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import { AuthService } from '../services/AuthService';
import { useAuthSessionViewModel } from '../viewmodels/useAuthSessionViewModel';
import { LoginScreen } from '../views/LoginScreen';
import { HomeScreen } from '../../home/views/HomeScreen';
import { DASHBOARD_VACIO, DashboardService } from '../../dashboard/services/DashboardService';
import { EmpleadosService } from '../../empleados/services/EmpleadosService';

class InMemoryStorage implements ISecureStorage {
  token: string | null = 'jwt-admin-saori';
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

class AuthFlowHttpClient implements IHttpClient {
  logoutMode: 'ok' | 'network_error' | 'server_500' = 'ok';
  logoutCalls: Array<{ url: string; headers?: Record<string, string> }> = [];

  async get<T>(url: string): Promise<HttpResponse<T>> {
    if (url.endsWith('/api/auth/session')) {
      return {
        status: 200,
        ok: true,
        data: {
          status: 'success',
          data: {
            idUsuario: 'admin-1',
            nombre: 'Saori Nava',
            correo: 'saori.admin@assetops.com',
          },
        } as unknown as T,
      };
    }
    if (url.includes('/api/dashboard')) {
      return { status: 200, ok: true, data: DASHBOARD_VACIO as unknown as T };
    }
    if (url.includes('/api/empleados')) {
      return { status: 200, ok: true, data: { status: 'success', data: [] } as unknown as T };
    }
    return { status: 200, ok: true, data: [] as unknown as T };
  }

  async post<T>(url: string, _body?: unknown, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    if (url.endsWith('/api/auth/logout-global')) {
      this.logoutCalls.push({ url, headers });
      if (this.logoutMode === 'network_error') {
        throw new NetworkError('Sin conexión con el servidor');
      }
      if (this.logoutMode === 'server_500') {
        return {
          status: 500,
          ok: false,
          data: { status: 'error', message: 'Error interno al revocar sesiones' } as unknown as T,
        };
      }
      return {
        status: 200,
        ok: true,
        data: { status: 'success', message: 'Sesión global revocada' } as unknown as T,
      };
    }
    return { status: 200, ok: true, data: {} as T };
  }

  async put<T>(): Promise<HttpResponse<T>> {
    return { status: 200, ok: true, data: {} as T };
  }

  async patch<T>(): Promise<HttpResponse<T>> {
    return { status: 200, ok: true, data: {} as T };
  }
}

const AuthFlowHarness: React.FC<{
  authService: AuthService;
  dashboardService: DashboardService;
  empleadosService: EmpleadosService;
}> = ({ authService, dashboardService, empleadosService }) => {
  const vm = useAuthSessionViewModel(authService);

  if (vm.sessionState.status === 'autenticado') {
    return (
      <HomeScreen
        usuario={vm.sessionState.usuario}
        onCerrarSesion={() => {
          void vm.cerrarSesion();
        }}
        cerrandoSesion={vm.cerrandoSesion}
        errorLogout={vm.errorLogout}
        onReintentarLogout={() => {
          void vm.cerrarSesion();
        }}
        onConfirmarCierreLocal={() => {
          void vm.confirmarCierreLocal();
        }}
        onDescartarErrorLogout={vm.descartarErrorLogout}
        dashboardService={dashboardService}
        empleadosService={empleadosService}
      />
    );
  }

  if (vm.sessionState.status === 'no_autenticado') {
    return (
      <LoginScreen
        authService={authService}
        avisoSesion={vm.avisoLogoutExitoso}
        onLoginExitoso={() => {
          void vm.notificarLoginExitoso();
        }}
      />
    );
  }

  return null;
};

describe('Acceso, Bienvenida y Cierre de Sesión Global (Confirmación Estricta del Servidor)', () => {
  test('Muestra "Sesión cerrada en todos los dispositivos" ÚNICAMENTE cuando POST /api/auth/logout-global responde 200 OK', async () => {
    const http = new AuthFlowHttpClient();
    const storage = new InMemoryStorage();
    const authService = new AuthService(http, storage, 'http://localhost:3000');
    const dashboardService = new DashboardService(http, storage, 'http://localhost:3000');
    const empleadosService = new EmpleadosService(http, storage, 'http://localhost:3000');

    render(
      <AuthFlowHarness
        authService={authService}
        dashboardService={dashboardService}
        empleadosService={empleadosService}
      />
    );

    expect(await screen.findByText(/Hola, Saori/i)).toBeTruthy();

    // Navega a Empleados donde se muestra la identidad completa del administrador y el botón de cierre global
    fireEvent.click(screen.getByRole('tab', { name: 'Empleados' }));
    expect(await screen.findByText('saori.admin@assetops.com')).toBeTruthy();

    fireEvent.click(screen.getByTestId('boton-logout-global-empleados'));

    // Redirige a LoginScreen y muestra la confirmación exacta del cierre global
    expect(await screen.findByText(/Bienvenido\s+de nuevo\./i)).toBeTruthy();
    expect(screen.getByTestId('banner-aviso-sesion').textContent).toBe(
      'Sesión cerrada en todos los dispositivos'
    );
    expect(http.logoutCalls).toHaveLength(1);
    expect(http.logoutCalls[0]?.url).toBe('http://localhost:3000/api/auth/logout-global');
    expect(http.logoutCalls[0]?.headers?.Authorization).toBe('Bearer jwt-admin-saori');
    expect(await storage.obtenerToken()).toBeNull();
  });

  test('Cuando POST /api/auth/logout-global falla con HTTP 500 NO muestra éxito global, muestra aviso de error y permite cierre local sin afirmar cierre global', async () => {
    const http = new AuthFlowHttpClient();
    http.logoutMode = 'server_500';
    const storage = new InMemoryStorage();
    const authService = new AuthService(http, storage, 'http://localhost:3000');
    const dashboardService = new DashboardService(http, storage, 'http://localhost:3000');
    const empleadosService = new EmpleadosService(http, storage, 'http://localhost:3000');

    render(
      <AuthFlowHarness
        authService={authService}
        dashboardService={dashboardService}
        empleadosService={empleadosService}
      />
    );

    expect(await screen.findByText(/Hola, Saori/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Empleados' }));
    fireEvent.click(await screen.findByTestId('boton-logout-global-empleados'));

    // Muestra aviso de error explícito y NUNCA muestra "Sesión cerrada en todos los dispositivos"
    expect(await screen.findByTestId('alerta-error-logout-global')).toBeTruthy();
    expect(screen.queryByText(/Sesión cerrada en todos los dispositivos/i)).toBeNull();
    expect(screen.getByText(/Error interno al revocar sesiones/i)).toBeTruthy();
    expect(await storage.obtenerToken()).toBe('jwt-admin-saori');

    // Al confirmar cierre local, borra token y redirige a LoginScreen SIN afirmar cierre global
    fireEvent.click(screen.getByTestId('boton-confirmar-cierre-local'));

    await waitFor(async () => {
      expect(await storage.obtenerToken()).toBeNull();
    });
    expect(await screen.findByText(/Bienvenido\s+de nuevo\./i)).toBeTruthy();
    expect(screen.queryByTestId('banner-aviso-sesion')).toBeNull();
    expect(screen.queryByText(/Sesión cerrada en todos los dispositivos/i)).toBeNull();
  });

  test('Ante NetworkError muestra aviso de error y tras reintentar con 200 OK confirma "Sesión cerrada en todos los dispositivos"', async () => {
    const http = new AuthFlowHttpClient();
    http.logoutMode = 'network_error';
    const storage = new InMemoryStorage();
    const authService = new AuthService(http, storage, 'http://localhost:3000');
    const dashboardService = new DashboardService(http, storage, 'http://localhost:3000');
    const empleadosService = new EmpleadosService(http, storage, 'http://localhost:3000');

    render(
      <AuthFlowHarness
        authService={authService}
        dashboardService={dashboardService}
        empleadosService={empleadosService}
      />
    );

    expect(await screen.findByText(/Hola, Saori/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Empleados' }));
    fireEvent.click(await screen.findByTestId('boton-logout-global-empleados'));

    expect(await screen.findByTestId('alerta-error-logout-global')).toBeTruthy();
    expect(screen.getByText(/Sin conexión con el servidor/i)).toBeTruthy();
    expect(screen.queryByText(/Sesión cerrada en todos los dispositivos/i)).toBeNull();
    expect(await storage.obtenerToken()).toBe('jwt-admin-saori');

    // Restaura red y reintenta cierre global -> ahora responde 200 OK
    http.logoutMode = 'ok';
    fireEvent.click(screen.getByTestId('boton-reintentar-logout-global'));

    expect(await screen.findByText(/Bienvenido\s+de nuevo\./i)).toBeTruthy();
    expect(screen.getByTestId('banner-aviso-sesion').textContent).toBe(
      'Sesión cerrada en todos los dispositivos'
    );
    expect(http.logoutCalls).toHaveLength(2);
    expect(await storage.obtenerToken()).toBeNull();
  });
});
