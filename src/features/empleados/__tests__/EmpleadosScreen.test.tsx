import React from 'react';
import { describe, test, expect } from '@jest/globals';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HttpResponse, IHttpClient } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import { EmpleadosService } from '../services/EmpleadosService';
import { EmpleadosScreen } from '../views/EmpleadosScreen';

class MockStorage implements ISecureStorage {
  async guardarToken(): Promise<void> {}
  async obtenerToken(): Promise<string | null> {
    return 'jwt-test-token';
  }
  async eliminarToken(): Promise<void> {}
}

interface FakeEmpRecord {
  idEmpleado: string;
  nombre: string;
  correo: string;
  numeroEmpleado: string;
  departamento: string;
  cargo: string;
  activo: boolean;
  licenciasAsignadas: number;
}

class FakeEmpleadosBackend implements IHttpClient {
  empleados: FakeEmpRecord[] = [
    {
      idEmpleado: 'e-1',
      nombre: 'Laura Méndez',
      correo: 'laura@empresa.com',
      numeroEmpleado: 'EMP-001',
      departamento: 'Diseño',
      cargo: 'UX Lead',
      activo: true,
      licenciasAsignadas: 2,
    },
    {
      idEmpleado: 'e-2',
      nombre: 'Carlos Vega',
      correo: 'carlos@empresa.com',
      numeroEmpleado: 'EMP-002',
      departamento: 'Ingeniería',
      cargo: 'Backend Dev',
      activo: true,
      licenciasAsignadas: 0,
    },
    {
      idEmpleado: 'e-3',
      nombre: 'Marcos Silva',
      correo: 'marcos@empresa.com',
      numeroEmpleado: 'EMP-003',
      departamento: 'Finanzas',
      cargo: 'Analista',
      activo: false,
      licenciasAsignadas: 0,
    },
  ];

  requests: Array<{ method: string; url: string; body?: any }> = [];
  nextCorreoStatus: 'SENT' | 'FAILED' | 'SKIPPED' | null = 'SENT';

  async get<T>(url: string): Promise<HttpResponse<T>> {
    this.requests.push({ method: 'GET', url });
    const parsed = new URL(url);
    let resultado = [...this.empleados];

    if (parsed.pathname === '/api/empleados/buscar') {
      const q = (parsed.searchParams.get('busqueda') || '').toLowerCase();
      const depto = (parsed.searchParams.get('departamento') || '').toLowerCase();
      const activoParam = parsed.searchParams.get('activo');

      if (q) {
        resultado = resultado.filter(
          (e) =>
            e.nombre.toLowerCase().includes(q) ||
            e.departamento.toLowerCase().includes(q) ||
            e.cargo.toLowerCase().includes(q) ||
            e.numeroEmpleado.toLowerCase().includes(q)
        );
      }
      if (depto) {
        resultado = resultado.filter((e) => e.departamento.toLowerCase() === depto);
      }
      if (activoParam === 'true') {
        resultado = resultado.filter((e) => e.activo);
      } else if (activoParam === 'false') {
        resultado = resultado.filter((e) => !e.activo);
      }
    }

    return {
      status: 200,
      ok: true,
      data: { status: 'success', data: resultado } as unknown as T,
    };
  }

  async post<T>(url: string, body?: any): Promise<HttpResponse<T>> {
    this.requests.push({ method: 'POST', url, body });

    if (url.endsWith('/api/empleados')) {
      if (this.empleados.some((e) => e.correo === body.correo)) {
        return {
          status: 409,
          ok: false,
          data: { status: 'error', message: 'El correo electrónico ya está registrado.' } as unknown as T,
        };
      }
      if (this.empleados.some((e) => e.numeroEmpleado === body.numeroEmpleado)) {
        return {
          status: 409,
          ok: false,
          data: { status: 'error', message: 'El número de empleado ya existe.' } as unknown as T,
        };
      }

      const nuevo: FakeEmpRecord = {
        idEmpleado: `e-${this.empleados.length + 1}`,
        nombre: body.nombre,
        correo: body.correo,
        numeroEmpleado: body.numeroEmpleado,
        departamento: body.departamento,
        cargo: body.cargo,
        activo: true,
        licenciasAsignadas: 0,
      };
      this.empleados.unshift(nuevo);

      return {
        status: 201,
        ok: true,
        data: {
          status: 'success',
          data: {
            ...nuevo,
            ...(body.enviarCorreoBienvenida && this.nextCorreoStatus
              ? { correoStatus: this.nextCorreoStatus }
              : {}),
          },
        } as unknown as T,
      };
    }

    return { status: 404, ok: false, data: { status: 'error', message: 'No encontrado' } as unknown as T };
  }

  async put<T>(url: string, body?: any): Promise<HttpResponse<T>> {
    this.requests.push({ method: 'PUT', url, body });
    const match = /\/api\/empleados\/([^/]+)$/.exec(url);
    const id = match?.[1];
    const emp = this.empleados.find((e) => e.idEmpleado === id);
    if (!emp) {
      return { status: 404, ok: false, data: { status: 'error', message: 'Empleado no encontrado' } as unknown as T };
    }
    emp.nombre = body.nombre;
    emp.correo = body.correo;
    emp.numeroEmpleado = body.numeroEmpleado;
    emp.departamento = body.departamento;
    emp.cargo = body.cargo;

    return {
      status: 200,
      ok: true,
      data: { status: 'success', data: { ...emp } } as unknown as T,
    };
  }

  async patch<T>(url: string, body?: any): Promise<HttpResponse<T>> {
    this.requests.push({ method: 'PATCH', url, body });
    const match = /\/api\/empleados\/([^/]+)\/desactivar$/.exec(url);
    const id = match?.[1];
    const emp = this.empleados.find((e) => e.idEmpleado === id);
    if (!emp) {
      return { status: 404, ok: false, data: { status: 'error', message: 'Empleado no encontrado' } as unknown as T };
    }
    if (emp.licenciasAsignadas > 0) {
      return {
        status: 409,
        ok: false,
        data: {
          status: 'error',
          message: 'No se puede desactivar al empleado porque aún tiene licencias activas asignadas.',
        } as unknown as T,
      };
    }
    emp.activo = false;
    return {
      status: 200,
      ok: true,
      data: {
        status: 'success',
        message: 'Empleado desactivado correctamente.',
        data: { ...emp },
      } as unknown as T,
    };
  }
}

describe('EmpleadosScreen - Módulo Completo de Empleados (CRUD, Búsqueda, Correo Bienvenida, Desactivar 409)', () => {
  test('Muestra listado con datos, estado activo/inactivo, contador de licencias y filtros combinables', async () => {
    const backend = new FakeEmpleadosBackend();
    const service = new EmpleadosService(backend, new MockStorage(), 'http://localhost:3000');

    render(<EmpleadosScreen empleadosService={service} debounceMs={0} />);

    expect(await screen.findByText('Laura Méndez')).toBeTruthy();
    expect(screen.getByText('EMP-001')).toBeTruthy();
    expect(screen.getByText('2 licencias asignadas')).toBeTruthy();
    expect(screen.getByText('Carlos Vega')).toBeTruthy();
    expect(screen.getByText('Marcos Silva')).toBeTruthy();

    // Filtro por estado inactivos
    fireEvent.click(screen.getByTestId('filtro-estado-inactivos'));
    await waitFor(() => {
      expect(screen.queryByText('Laura Méndez')).toBeNull();
      expect(screen.getByText('Marcos Silva')).toBeTruthy();
    });

    // Filtro por activos + búsqueda
    fireEvent.click(screen.getByTestId('filtro-estado-activos'));
    fireEvent.change(screen.getByTestId('input-buscar-empleados'), { target: { value: 'Backend' } });

    await waitFor(() => {
      expect(screen.getByText('Carlos Vega')).toBeTruthy();
      expect(screen.queryByText('Laura Méndez')).toBeNull();
    });

    expect(
      backend.requests.some(
        (r) => r.method === 'GET' && r.url.includes('/api/empleados/buscar?') && r.url.includes('activo=true')
      )
    ).toBe(true);
  });

  test('Alta de empleado normaliza numeroEmpleado a MAYÚSCULAS, envía enviarCorreoBienvenida: true y confirma en UI', async () => {
    const backend = new FakeEmpleadosBackend();
    const service = new EmpleadosService(backend, new MockStorage(), 'http://localhost:3000');

    render(<EmpleadosScreen empleadosService={service} debounceMs={0} />);
    expect(await screen.findByText('Laura Méndez')).toBeTruthy();

    fireEvent.click(screen.getByTestId('boton-nuevo-empleado'));
    expect(await screen.findByText('Registrar empleado', { selector: '[role="heading"]' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Sofía Torres' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: '  SOFIA@Empresa.COM  ' } });
    fireEvent.change(screen.getByLabelText('Número de empleado'), { target: { value: '  emp-015  ' } });
    fireEvent.change(screen.getByLabelText('Departamento'), { target: { value: 'Producto' } });
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'PM' } });

    // El switch de correo de bienvenida inicia activo (true)
    const switchEl = screen.getByTestId('switch-correo-bienvenida');
    expect(switchEl.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByTestId('boton-guardar-empleado'));

    // Confirma en UI "Empleado registrado y correo enviado" SOLO cuando el servidor confirma SENT
    expect(await screen.findByTestId('banner-exito-empleados')).toBeTruthy();
    expect(screen.getByText('Empleado registrado y correo enviado')).toBeTruthy();

    // Verifica payload exacto enviado al backend y que nunca se llama manualmente a /api/notificaciones/bienvenida
    const postEmp = backend.requests.find((r) => r.method === 'POST' && r.url.endsWith('/api/empleados'));
    expect(postEmp).toBeTruthy();
    expect(postEmp?.body).toEqual({
      nombre: 'Sofía Torres',
      correo: 'sofia@empresa.com',
      numeroEmpleado: 'EMP-015',
      departamento: 'Producto',
      cargo: 'PM',
      enviarCorreoBienvenida: true,
    });
    expect(backend.requests.some((r) => r.url.includes('/api/notificaciones/bienvenida'))).toBe(false);
    expect(await screen.findByText('EMP-015')).toBeTruthy();
  });

  test('Cuando el servidor responde 201 con correoStatus FAILED o SKIPPED NO dice "Correo enviado" y muestra advertencia', async () => {
    const backend = new FakeEmpleadosBackend();
    backend.nextCorreoStatus = 'FAILED';
    const service = new EmpleadosService(backend, new MockStorage(), 'http://localhost:3000');

    render(<EmpleadosScreen empleadosService={service} debounceMs={0} />);
    expect(await screen.findByText('Laura Méndez')).toBeTruthy();

    // 1) Caso FAILED
    fireEvent.click(screen.getByTestId('boton-nuevo-empleado'));
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Pedro Díaz' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'pedro@empresa.com' } });
    fireEvent.change(screen.getByLabelText('Número de empleado'), { target: { value: 'emp-050' } });
    fireEvent.change(screen.getByLabelText('Departamento'), { target: { value: 'TI' } });
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'DevOps' } });
    fireEvent.click(screen.getByTestId('boton-guardar-empleado'));

    expect(await screen.findByTestId('banner-advertencia-empleados')).toBeTruthy();
    expect(
      screen.getByText(/Empleado registrado, pero el correo de bienvenida no pudo enviarse/i)
    ).toBeTruthy();
    expect(screen.queryByText(/correo enviado/i)).toBeNull();

    // 2) Caso SKIPPED
    backend.nextCorreoStatus = 'SKIPPED';
    fireEvent.click(screen.getByTestId('boton-nuevo-empleado'));
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Lucía Solís' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'lucia@empresa.com' } });
    fireEvent.change(screen.getByLabelText('Número de empleado'), { target: { value: 'emp-051' } });
    fireEvent.change(screen.getByLabelText('Departamento'), { target: { value: 'TI' } });
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'QA' } });
    fireEvent.click(screen.getByTestId('boton-guardar-empleado'));

    expect(
      await screen.findByText(/correo de bienvenida fue omitido y no se envió/i)
    ).toBeTruthy();
    expect(screen.getByTestId('banner-advertencia-empleados')).toBeTruthy();
    expect(screen.queryByText(/correo enviado/i)).toBeNull();
  });

  test('Alta muestra error claro por campo ante 409 Conflict por correo duplicado', async () => {
    const backend = new FakeEmpleadosBackend();
    const service = new EmpleadosService(backend, new MockStorage(), 'http://localhost:3000');

    render(<EmpleadosScreen empleadosService={service} debounceMs={0} />);
    expect(await screen.findByText('Laura Méndez')).toBeTruthy();

    fireEvent.click(screen.getByTestId('boton-nuevo-empleado'));
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Otra Laura' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'laura@empresa.com' } });
    fireEvent.change(screen.getByLabelText('Número de empleado'), { target: { value: 'emp-999' } });
    fireEvent.change(screen.getByLabelText('Departamento'), { target: { value: 'Diseño' } });
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'UI' } });

    fireEvent.click(screen.getByTestId('boton-guardar-empleado'));

    expect(await screen.findByTestId('error-campo-correo')).toBeTruthy();
    expect(screen.getByTestId('error-campo-correo').textContent).toMatch(/ya está registrado/i);
  });

  test('Edición envía PUT /api/empleados/:id con numeroEmpleado normalizado a MAYÚSCULAS', async () => {
    const backend = new FakeEmpleadosBackend();
    const service = new EmpleadosService(backend, new MockStorage(), 'http://localhost:3000');

    render(<EmpleadosScreen empleadosService={service} debounceMs={0} />);
    expect(await screen.findByText('Carlos Vega')).toBeTruthy();

    fireEvent.click(screen.getByTestId('boton-editar-EMP-002'));
    expect(await screen.findByText('Editar empleado')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Número de empleado'), { target: { value: '  emp-202  ' } });
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'Senior Backend Dev' } });
    fireEvent.click(screen.getByTestId('boton-guardar-empleado'));

    await waitFor(() => {
      expect(screen.getByText('EMP-202')).toBeTruthy();
    });

    const putReq = backend.requests.find((r) => r.method === 'PUT');
    expect(putReq?.url).toBe('http://localhost:3000/api/empleados/e-2');
    expect(putReq?.body.numeroEmpleado).toBe('EMP-202');
    expect(putReq?.body.cargo).toBe('Senior Backend Dev');
  });

  test('Bloqueo 409 al desactivar empleado con licencias activas muestra aviso claro y permite desactivar sin licencias', async () => {
    const backend = new FakeEmpleadosBackend();
    const service = new EmpleadosService(backend, new MockStorage(), 'http://localhost:3000');

    render(<EmpleadosScreen empleadosService={service} debounceMs={0} />);
    expect(await screen.findByText('Laura Méndez')).toBeTruthy();

    // 1) Intentar desactivar a Laura Méndez (tiene 2 licencias activas -> 409)
    fireEvent.click(screen.getByTestId('boton-desactivar-EMP-001'));
    expect(await screen.findByText('Desactivar empleado')).toBeTruthy();

    fireEvent.click(screen.getByTestId('boton-confirmar-desactivar'));

    expect(await screen.findByTestId('error-desactivar-empleado')).toBeTruthy();
    expect(
      screen.getByText(/no se puede desactivar al empleado porque aún tiene licencias activas asignadas/i)
    ).toBeTruthy();

    // Cerrar modal de Laura
    fireEvent.click(screen.getByLabelText('Cancelar desactivación'));

    // 2) Desactivar a Carlos Vega (0 licencias -> 200 OK)
    fireEvent.click(screen.getByTestId('boton-desactivar-EMP-002'));
    fireEvent.click(await screen.findByTestId('boton-confirmar-desactivar'));

    await waitFor(() => {
      expect(screen.queryByTestId('modal-desactivar-empleado')).toBeNull();
    });
    expect(await screen.findByTestId('banner-exito-empleados')).toBeTruthy();
    expect(
      backend.requests.some(
        (r) => r.method === 'PATCH' && r.url === 'http://localhost:3000/api/empleados/e-2/desactivar'
      )
    ).toBe(true);
  });
});
