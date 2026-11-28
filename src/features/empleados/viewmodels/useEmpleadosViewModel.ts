import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HttpError, NetworkError } from '../../../core/network/IHttpClient';
import { MENSAJE_BLOQUEO_LICENCIAS_ACTIVAS } from '../commands/desactivarEmpleadoCommand';
import {
  Empleado,
  ErroresCamposEmpleado,
  FiltroActivoEmpleado,
  FiltrosEmpleados,
  IEmpleadosService,
  normalizarCorreoEmpleado,
  normalizarNumeroEmpleado,
} from '../models/types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface FormularioEmpleadoState {
  readonly nombre: string;
  readonly correo: string;
  readonly numeroEmpleado: string;
  readonly departamento: string;
  readonly cargo: string;
  readonly enviarCorreoBienvenida: boolean;
}

const FORMULARIO_VACIO: FormularioEmpleadoState = {
  nombre: '',
  correo: '',
  numeroEmpleado: '',
  departamento: '',
  cargo: '',
  enviarCorreoBienvenida: true,
};

/**
 * Mapea errores de servidor 400/409 a campos específicos cuando el backend indica
 * el campo conflictivo o un arreglo/diccionario de errores de validación.
 */
export function mapearErroresServidorPorCampo(error: HttpError): ErroresCamposEmpleado {
  const errores: ErroresCamposEmpleado = {};
  const data = error.responseData;

  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const rawErrors = obj.errors ?? obj.errores ?? obj.fields;

    if (Array.isArray(rawErrors)) {
      for (const item of rawErrors) {
        if (item && typeof item === 'object') {
          const entry = item as Record<string, unknown>;
          const field = String(entry.field ?? entry.campo ?? entry.path ?? '');
          const msg = String(entry.message ?? entry.mensaje ?? '');
          if (field && msg && ['nombre', 'correo', 'numeroEmpleado', 'departamento', 'cargo'].includes(field)) {
            errores[field as keyof ErroresCamposEmpleado] = msg;
          }
        }
      }
    } else if (rawErrors && typeof rawErrors === 'object') {
      for (const [key, val] of Object.entries(rawErrors as Record<string, unknown>)) {
        if (
          typeof val === 'string' &&
          ['nombre', 'correo', 'numeroEmpleado', 'departamento', 'cargo'].includes(key)
        ) {
          errores[key as keyof ErroresCamposEmpleado] = val;
        }
      }
    }
  }

  if (Object.keys(errores).length === 0 && (error.status === 409 || error.status === 400)) {
    const msgLower = error.message.toLowerCase();
    if (msgLower.includes('correo') || msgLower.includes('email')) {
      errores.correo = error.message;
    }
    if (
      msgLower.includes('numeroempleado') ||
      msgLower.includes('número de empleado') ||
      msgLower.includes('numero de empleado') ||
      msgLower.includes('nómina') ||
      msgLower.includes('codigo') ||
      msgLower.includes('código')
    ) {
      errores.numeroEmpleado = error.message;
    }
    if (msgLower.includes('nombre') && !errores.correo && !errores.numeroEmpleado) {
      errores.nombre = error.message;
    }
    if (msgLower.includes('departamento') && !errores.correo && !errores.numeroEmpleado) {
      errores.departamento = error.message;
    }
    if (msgLower.includes('cargo') && !errores.correo && !errores.numeroEmpleado) {
      errores.cargo = error.message;
    }
  }

  return errores;
}

export interface UseEmpleadosViewModelReturn {
  readonly empleados: Empleado[];
  readonly departamentosDisponibles: string[];
  readonly cargando: boolean;
  readonly refrescando: boolean;
  readonly errorCarga: string | null;
  readonly busqueda: string;
  readonly departamentoFiltro: string;
  readonly filtroActivo: FiltroActivoEmpleado;
  readonly avisoExito: string | null;
  readonly avisoTipo: 'exito' | 'advertencia';
  readonly modalFormularioVisible: boolean;
  readonly empleadoEditando: Empleado | null;
  readonly formulario: FormularioEmpleadoState;
  readonly guardando: boolean;
  readonly errorFormulario: string | null;
  readonly erroresCampos: ErroresCamposEmpleado;
  readonly empleadoADesactivar: Empleado | null;
  readonly desactivando: boolean;
  readonly errorDesactivar: string | null;
  readonly setBusqueda: (valor: string) => void;
  readonly setDepartamentoFiltro: (valor: string) => void;
  readonly setFiltroActivo: (valor: FiltroActivoEmpleado) => void;
  readonly limpiarFiltros: () => void;
  readonly recargar: () => Promise<void>;
  readonly refrescar: () => Promise<void>;
  readonly descartarAvisoExito: () => void;
  readonly abrirModalCrear: () => void;
  readonly abrirModalEditar: (empleado: Empleado) => void;
  readonly cerrarModalFormulario: () => void;
  readonly actualizarCampoFormulario: <K extends keyof FormularioEmpleadoState>(
    campo: K,
    valor: FormularioEmpleadoState[K]
  ) => void;
  readonly guardarEmpleado: () => Promise<boolean>;
  readonly abrirModalDesactivar: (empleado: Empleado) => void;
  readonly cerrarModalDesactivar: () => void;
  readonly confirmarDesactivacion: () => Promise<boolean>;
}

/**
 * Capa ViewModel (MVVM) para el módulo de Empleados.
 * - SRP: Centraliza estado reactivo, debounce de búsqueda (300 ms), validaciones de formulario
 *   y manejo explícito de errores HTTP (400, 404, 409).
 * - DIP / ISP: Depende únicamente de IEmpleadosService.
 */
export const useEmpleadosViewModel = (
  empleadosService?: IEmpleadosService,
  debounceMs: number = 300
): UseEmpleadosViewModelReturn => {
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [departamentosConocidos, setDepartamentosConocidos] = useState<string[]>([]);
  const [cargando, setCargando] = useState<boolean>(false);
  const [refrescando, setRefrescando] = useState<boolean>(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState<string>('');
  const [busquedaDebounced, setBusquedaDebounced] = useState<string>('');
  const [departamentoFiltro, setDepartamentoFiltro] = useState<string>('');
  const [filtroActivo, setFiltroActivo] = useState<FiltroActivoEmpleado>('todos');

  const [avisoExito, setAvisoExito] = useState<string | null>(null);
  const [avisoTipo, setAvisoTipo] = useState<'exito' | 'advertencia'>('exito');

  // Estado modal crear / editar
  const [modalFormularioVisible, setModalFormularioVisible] = useState<boolean>(false);
  const [empleadoEditando, setEmpleadoEditando] = useState<Empleado | null>(null);
  const [formulario, setFormulario] = useState<FormularioEmpleadoState>(FORMULARIO_VACIO);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [erroresCampos, setErroresCampos] = useState<ErroresCamposEmpleado>({});

  // Estado modal desactivar
  const [empleadoADesactivar, setEmpleadoADesactivar] = useState<Empleado | null>(null);
  const [desactivando, setDesactivando] = useState<boolean>(false);
  const [errorDesactivar, setErrorDesactivar] = useState<string | null>(null);

  const requestSeqRef = useRef<number>(0);

  // Debounce de búsqueda (300 ms por defecto)
  useEffect(() => {
    if (debounceMs <= 0) {
      setBusquedaDebounced(busqueda);
      return;
    }
    const timer = setTimeout(() => {
      setBusquedaDebounced(busqueda);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [busqueda, debounceMs]);

  const construirFiltros = useCallback((): FiltrosEmpleados => {
    const activo =
      filtroActivo === 'activos' ? true : filtroActivo === 'inactivos' ? false : undefined;
    return {
      busqueda: busquedaDebounced.trim() || undefined,
      departamento: departamentoFiltro.trim() || undefined,
      activo,
    };
  }, [busquedaDebounced, departamentoFiltro, filtroActivo]);

  const cargarEmpleados = useCallback(
    async (esRefresh: boolean = false): Promise<void> => {
      if (!empleadosService) {
        setEmpleados([]);
        return;
      }

      const seq = ++requestSeqRef.current;
      if (esRefresh) {
        setRefrescando(true);
      } else {
        setCargando(true);
      }
      setErrorCarga(null);

      try {
        const lista = await empleadosService.listarEmpleados(construirFiltros());
        if (seq !== requestSeqRef.current) {
          return;
        }
        setEmpleados(lista);
        setDepartamentosConocidos((prev) => {
          const set = new Set<string>(prev);
          for (const emp of lista) {
            if (emp.departamento.trim().length > 0) {
              set.add(emp.departamento.trim());
            }
          }
          return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
        });
      } catch (error: unknown) {
        if (seq !== requestSeqRef.current) {
          return;
        }
        const mensaje =
          (error instanceof HttpError || error instanceof NetworkError || error instanceof Error) &&
          error.message.trim().length > 0
            ? error.message
            : 'No se pudo cargar el directorio de empleados.';
        setErrorCarga(mensaje);
      } finally {
        if (seq === requestSeqRef.current) {
          setCargando(false);
          setRefrescando(false);
        }
      }
    },
    [construirFiltros, empleadosService]
  );

  useEffect(() => {
    void cargarEmpleados(false);
  }, [cargarEmpleados]);

  const departamentosDisponibles = useMemo(() => {
    if (departamentoFiltro && !departamentosConocidos.includes(departamentoFiltro)) {
      return [...departamentosConocidos, departamentoFiltro].sort((a, b) => a.localeCompare(b, 'es'));
    }
    return departamentosConocidos;
  }, [departamentoFiltro, departamentosConocidos]);

  const limpiarFiltros = useCallback(() => {
    setBusqueda('');
    setBusquedaDebounced('');
    setDepartamentoFiltro('');
    setFiltroActivo('todos');
  }, []);

  const recargar = useCallback(async () => {
    await cargarEmpleados(false);
  }, [cargarEmpleados]);

  const refrescar = useCallback(async () => {
    await cargarEmpleados(true);
  }, [cargarEmpleados]);

  const descartarAvisoExito = useCallback(() => {
    setAvisoExito(null);
  }, []);

  const abrirModalCrear = useCallback(() => {
    setEmpleadoEditando(null);
    setFormulario(FORMULARIO_VACIO);
    setErrorFormulario(null);
    setErroresCampos({});
    setModalFormularioVisible(true);
  }, []);

  const abrirModalEditar = useCallback((empleado: Empleado) => {
    setEmpleadoEditando(empleado);
    setFormulario({
      nombre: empleado.nombre,
      correo: empleado.correo,
      numeroEmpleado: empleado.numeroEmpleado,
      departamento: empleado.departamento,
      cargo: empleado.cargo,
      enviarCorreoBienvenida: false,
    });
    setErrorFormulario(null);
    setErroresCampos({});
    setModalFormularioVisible(true);
  }, []);

  const cerrarModalFormulario = useCallback(() => {
    if (guardando) return;
    setModalFormularioVisible(false);
    setEmpleadoEditando(null);
    setErrorFormulario(null);
    setErroresCampos({});
  }, [guardando]);

  const actualizarCampoFormulario = useCallback(
    <K extends keyof FormularioEmpleadoState>(campo: K, valor: FormularioEmpleadoState[K]) => {
      setFormulario((prev) => ({ ...prev, [campo]: valor }));
      setErrorFormulario(null);
      if (campo !== 'enviarCorreoBienvenida') {
        const campoError = campo as keyof ErroresCamposEmpleado;
        setErroresCampos((prev) => {
          if (!prev[campoError]) return prev;
          const copia = { ...prev };
          delete copia[campoError];
          return copia;
        });
      }
    },
    []
  );

  const validarFormulario = (): ErroresCamposEmpleado => {
    const errs: ErroresCamposEmpleado = {};
    if (!formulario.nombre.trim()) {
      errs.nombre = 'El nombre completo es obligatorio.';
    }
    const correoLimpio = formulario.correo.trim();
    if (!correoLimpio) {
      errs.correo = 'El correo electrónico es obligatorio.';
    } else if (!EMAIL_REGEX.test(correoLimpio)) {
      errs.correo = 'Ingresa un correo electrónico válido.';
    }
    if (!formulario.numeroEmpleado.trim()) {
      errs.numeroEmpleado = 'El número de empleado es obligatorio.';
    }
    if (!formulario.departamento.trim()) {
      errs.departamento = 'El departamento es obligatorio.';
    }
    if (!formulario.cargo.trim()) {
      errs.cargo = 'El cargo es obligatorio.';
    }
    return errs;
  };

  const guardarEmpleado = useCallback(async (): Promise<boolean> => {
    if (guardando) return false;
    setErrorFormulario(null);

    const errs = validarFormulario();
    if (Object.keys(errs).length > 0) {
      setErroresCampos(errs);
      setErrorFormulario('Revisa los campos obligatorios marcados en el formulario.');
      return false;
    }

    if (!empleadosService) {
      setErrorFormulario('Servicio de empleados no disponible.');
      return false;
    }

    setErroresCampos({});
    setGuardando(true);

    const payloadBase = {
      nombre: formulario.nombre.trim(),
      correo: normalizarCorreoEmpleado(formulario.correo),
      numeroEmpleado: normalizarNumeroEmpleado(formulario.numeroEmpleado),
      departamento: formulario.departamento.trim(),
      cargo: formulario.cargo.trim(),
    };

    try {
      if (empleadoEditando) {
        const actualizado = await empleadosService.actualizarEmpleado(
          empleadoEditando.idEmpleado,
          payloadBase
        );
        setEmpleados((prev) =>
          prev.map((e) => (e.idEmpleado === actualizado.idEmpleado ? actualizado : e))
        );
        setAvisoTipo('exito');
        setAvisoExito(`Datos de ${actualizado.nombre} actualizados correctamente.`);
      } else {
        const resultado = await empleadosService.crearEmpleado({
          ...payloadBase,
          enviarCorreoBienvenida: formulario.enviarCorreoBienvenida,
        });
        if (formulario.enviarCorreoBienvenida) {
          if (resultado.correoBienvenidaEnviado && resultado.correoStatus === 'SENT') {
            setAvisoTipo('exito');
            setAvisoExito('Empleado registrado y correo enviado');
          } else {
            setAvisoTipo('advertencia');
            setAvisoExito(
              resultado.correoStatus === 'FAILED'
                ? 'Empleado registrado, pero el correo de bienvenida no pudo enviarse.'
                : 'Empleado registrado, pero el correo de bienvenida fue omitido y no se envió.'
            );
          }
        } else {
          setAvisoTipo('exito');
          setAvisoExito(`Empleado ${resultado.empleado.nombre} registrado correctamente.`);
        }
      }

      setModalFormularioVisible(false);
      setEmpleadoEditando(null);
      setFormulario(FORMULARIO_VACIO);
      await cargarEmpleados(false);
      return true;
    } catch (error: unknown) {
      if (error instanceof HttpError) {
        const camposErr = mapearErroresServidorPorCampo(error);
        if (Object.keys(camposErr).length > 0) {
          setErroresCampos(camposErr);
        }
        setErrorFormulario(error.message);
      } else if (error instanceof NetworkError || error instanceof Error) {
        setErrorFormulario(error.message);
      } else {
        setErrorFormulario('Ocurrió un error inesperado al guardar el empleado.');
      }
      return false;
    } finally {
      setGuardando(false);
    }
  }, [cargarEmpleados, empleadoEditando, empleadosService, formulario, guardando]);

  const abrirModalDesactivar = useCallback((empleado: Empleado) => {
    setEmpleadoADesactivar(empleado);
    setErrorDesactivar(null);
  }, []);

  const cerrarModalDesactivar = useCallback(() => {
    if (desactivando) return;
    setEmpleadoADesactivar(null);
    setErrorDesactivar(null);
  }, [desactivando]);

  const confirmarDesactivacion = useCallback(async (): Promise<boolean> => {
    if (!empleadoADesactivar || desactivando) return false;
    if (!empleadosService) {
      setErrorDesactivar('Servicio de empleados no disponible.');
      return false;
    }

    setDesactivando(true);
    setErrorDesactivar(null);

    try {
      const resultado = await empleadosService.desactivarEmpleado(empleadoADesactivar.idEmpleado);
      setEmpleados((prev) =>
        prev.map((e) =>
          e.idEmpleado === empleadoADesactivar.idEmpleado ? { ...e, activo: false } : e
        )
      );
      setAvisoTipo('exito');
      setAvisoExito(
        resultado.mensaje || `Empleado ${empleadoADesactivar.nombre} desactivado correctamente.`
      );
      setEmpleadoADesactivar(null);
      await cargarEmpleados(false);
      return true;
    } catch (error: unknown) {
      if (error instanceof HttpError && error.status === 409) {
        const msg = error.message.toLowerCase().includes('licencia')
          ? error.message
          : MENSAJE_BLOQUEO_LICENCIAS_ACTIVAS;
        setErrorDesactivar(msg);
      } else if (error instanceof HttpError || error instanceof NetworkError || error instanceof Error) {
        setErrorDesactivar(error.message);
      } else {
        setErrorDesactivar('No se pudo desactivar al empleado.');
      }
      return false;
    } finally {
      setDesactivando(false);
    }
  }, [cargarEmpleados, desactivando, empleadoADesactivar, empleadosService]);

  return {
    empleados,
    departamentosDisponibles,
    cargando,
    refrescando,
    errorCarga,
    busqueda,
    departamentoFiltro,
    filtroActivo,
    avisoExito,
    avisoTipo,
    modalFormularioVisible,
    empleadoEditando,
    formulario,
    guardando,
    errorFormulario,
    erroresCampos,
    empleadoADesactivar,
    desactivando,
    errorDesactivar,
    setBusqueda,
    setDepartamentoFiltro,
    setFiltroActivo,
    limpiarFiltros,
    recargar,
    refrescar,
    descartarAvisoExito,
    abrirModalCrear,
    abrirModalEditar,
    cerrarModalFormulario,
    actualizarCampoFormulario,
    guardarEmpleado,
    abrirModalDesactivar,
    cerrarModalDesactivar,
    confirmarDesactivacion,
  };
};
