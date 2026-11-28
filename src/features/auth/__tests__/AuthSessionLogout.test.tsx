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
        onLoginExitoso={() => {
          void vm.notificarLoginExitoso();
        }}
      />
    );
  }

  return null;
};

describe('Acceso, Bienvenida y Cierre de Sesión Global (POST /api/auth/logout-global)', () => {
  test('Muestra identidad del administrador y cierra sesión globalmente cuando responde 200 OK', async () => {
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
    expect(screen.getByText('saori.admin@assetops.com')).toBeTruthy();

    fireEvent.click(screen.getByTestId('boton-logout-global-header'));

    expect(await screen.findByText(/Bienvenido\s+de nuevo\./i)).toBeTruthy();
    expect(http.logoutCalls).toHaveLength(1);
    expect(http.logoutCalls[0]?.url).toBe('http://localhost:3000/api/auth/logout-global');
    expect(http.logoutCalls[0]?.headers?.Authorization).toBe('Bearer jwt-admin-saori');
    expect(await storage.obtenerToken()).toBeNull();
  });

  test('Muestra aviso visible cuando POST /api/auth/logout-global falla y permite cierre local confirmado', async () => {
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

    fireEvent.click(screen.getByTestId('boton-logout-global-header'));

    // No oculta el error silenciosamente: muestra alerta accesible y conserva el token
    expect(await screen.findByTestId('alerta-error-logout-global')).toBeTruthy();
    expect(screen.getByText(/No se pudo revocar la sesión global/i)).toBeTruthy();
    expect(screen.getByText(/Error interno al revocar sesiones/i)).toBeTruthy();
    expect(await storage.obtenerToken()).toBe('jwt-admin-saori');

    // Al confirmar cierre local, borra token y redirige a LoginScreen
    fireEvent.click(screen.getByTestId('boton-confirmar-cierre-local'));

    await waitFor(async () => {
      expect(await storage.obtenerToken()).toBeNull();
    });
    expect(await screen.findByText(/Bienvenido\s+de nuevo\./i)).toBeTruthy();
  });

  test('Muestra aviso visible ante fallo de red en logout-global y permite reintentar exitosamente', async () => {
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

    // Dispara logout desde la pestaña Empleados
    fireEvent.click(screen.getByRole('tab', { name: 'Empleados' }));
    fireEvent.click(await screen.findByTestId('boton-logout-global-empleados'));

    expect(await screen.findByTestId('alerta-error-logout-global')).toBeTruthy();
    expect(screen.getByText(/Sin conexión con el servidor/i)).toBeTruthy();
    expect(await storage.obtenerToken()).toBe('jwt-admin-saori');

    // Restaura red y reintenta cierre global
    http.logoutMode = 'ok';
    fireEvent.click(screen.getByTestId('boton-reintentar-logout-global'));

    expect(await screen.findByText(/Bienvenido\s+de nuevo\./i)).toBeTruthy();
    expect(http.logoutCalls).toHaveLength(2);
    expect(await storage.obtenerToken()).toBeNull();
  });
});
