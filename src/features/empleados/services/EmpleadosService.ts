import { IHttpClient } from '../../../core/network/IHttpClient';
import { ISecureStorage } from '../../../core/storage/ISecureStorage';
import { ejecutarActualizarEmpleadoCommand } from '../commands/actualizarEmpleadoCommand';
import { ejecutarCrearEmpleadoCommand } from '../commands/crearEmpleadoCommand';
import { ejecutarDesactivarEmpleadoCommand } from '../commands/desactivarEmpleadoCommand';
import {
  ActualizarEmpleadoDTO,
  CrearEmpleadoDTO,
  Empleado,
  FiltrosEmpleados,
  IEmpleadosService,
  ResultadoCrearEmpleado,
  ResultadoDesactivarEmpleado,
} from '../models/types';
import { ejecutarListarEmpleadosQuery } from '../queries/listarEmpleadosQuery';

/**
 * Servicio de Dominio de Empleados (Orquestador CQRS)
 * - SRP: Orquesta los casos de uso de lectura y escritura de empleados.
 * - DIP: Depende exclusivamente de IHttpClient e ISecureStorage.
 * - ISP: Implementa IEmpleadosQueryService e IEmpleadosCommandService.
 */
export class EmpleadosService implements IEmpleadosService {
  private readonly httpClient: IHttpClient;
  private readonly secureStorage: ISecureStorage;
  private readonly baseUrl: string;

  constructor(httpClient: IHttpClient, secureStorage: ISecureStorage, baseUrl: string) {
    this.httpClient = httpClient;
    this.secureStorage = secureStorage;
    this.baseUrl = baseUrl;
  }

  async listarEmpleados(filtros?: FiltrosEmpleados): Promise<Empleado[]> {
    return ejecutarListarEmpleadosQuery(this.httpClient, this.secureStorage, this.baseUrl, filtros);
  }

  async crearEmpleado(dto: CrearEmpleadoDTO): Promise<ResultadoCrearEmpleado> {
    return ejecutarCrearEmpleadoCommand(dto, this.httpClient, this.secureStorage, this.baseUrl);
  }

  async actualizarEmpleado(idEmpleado: string, dto: ActualizarEmpleadoDTO): Promise<Empleado> {
    return ejecutarActualizarEmpleadoCommand(
      idEmpleado,
      dto,
      this.httpClient,
      this.secureStorage,
      this.baseUrl
    );
  }

  async desactivarEmpleado(idEmpleado: string): Promise<ResultadoDesactivarEmpleado> {
    return ejecutarDesactivarEmpleadoCommand(
      idEmpleado,
      this.httpClient,
      this.secureStorage,
      this.baseUrl
    );
  }
}
