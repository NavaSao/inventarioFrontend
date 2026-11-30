import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Modal,
  Platform,
  StatusBar,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SessionUser } from '../../auth/models/types';
import { DashboardScreen } from '../../dashboard/views/DashboardScreen';
import { DashboardService } from '../../dashboard/services/DashboardService';
import { LicenciasScreen } from '../../licencias/views/LicenciasScreen';
import { LicenciasService } from '../../licencias/services/LicenciasService';
import { FiltroPestana } from '../../licencias/models/types';
import { LicenciaDetalleScreen } from '../../licencias/views/LicenciaDetalleScreen';
import { EmpleadosAsignadosScreen } from '../../licencias/views/EmpleadosAsignadosScreen';
import { AsignarLicenciaScreen } from '../../asignaciones/views/AsignarLicenciaScreen';
import { LiberarCupoButton } from '../../asignaciones/views/LiberarCupoButton';
import { EmpleadosScreen } from '../../empleados/views/EmpleadosScreen';
import { IEmpleadosService } from '../../empleados/models/types';
import { BottomBar, PestanaNavegacion } from '../../navigation/BottomBar';
import { WifiOffIcon } from '../../../shared/components/Icons';

/** Pila de navegación dentro de la pestaña Licencias. */
export type VistaLicencias =
  | { readonly tipo: 'catalogo' }
  | { readonly tipo: 'detalle'; readonly id: string; readonly aviso?: string }
  | { readonly tipo: 'asignados'; readonly id: string }
  | { readonly tipo: 'asignar'; readonly id: string };

export interface HomeScreenProps {
  readonly usuario: SessionUser;
  readonly onCerrarSesion: () => void;
  readonly cerrandoSesion?: boolean;
  readonly errorLogout?: string | null;
  readonly onReintentarLogout?: () => void;
  readonly onConfirmarCierreLocal?: () => void;
  readonly onDescartarErrorLogout?: () => void;
  readonly dashboardService?: DashboardService;
  readonly licenciasService?: LicenciasService;
  readonly empleadosService?: IEmpleadosService;
}

/**
 * Capa View - Contenedor Principal Autenticado de AssetOps
 * - Conecta Dashboard (HU08), Licencias (HU05-HU07) y Empleados (Alta, Edición, Búsqueda, Desactivación).
 * - Integra cierre de sesión global con aviso explícito ante fallo de red/servidor.
 */
export const HomeScreen: React.FC<HomeScreenProps> = ({
  usuario,
  onCerrarSesion,
  cerrandoSesion = false,
  errorLogout = null,
  onReintentarLogout,
  onConfirmarCierreLocal,
  onDescartarErrorLogout,
  dashboardService,
  licenciasService,
  empleadosService,
}) => {
  const [pestanaActiva, setPestanaActiva] = useState<PestanaNavegacion>('inicio');
  const [licenciaIdSeleccionada, setLicenciaIdSeleccionada] = useState<string | undefined>(undefined);
  const [filtroLicenciasInicial, setFiltroLicenciasInicial] = useState<FiltroPestana>('todas');
  const [vista, setVista] = useState<VistaLicencias>({ tipo: 'catalogo' });

  const volver = (): boolean => {
    if (pestanaActiva !== 'licencias' || vista.tipo === 'catalogo') return false;
    setVista(vista.tipo === 'detalle' ? { tipo: 'catalogo' } : { tipo: 'detalle', id: vista.id });
    return true;
  };

  // Botón físico «atrás» de Android regresa dentro del flujo de licencias.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', volver);
    return () => sub.remove();
  });

  const seleccionarPestana = (p: PestanaNavegacion) => {
    setVista({ tipo: 'catalogo' });
    setLicenciaIdSeleccionada(undefined);
    setFiltroLicenciasInicial('todas');
    setPestanaActiva(p);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {pestanaActiva === 'inicio' && (
          <DashboardScreen
            dashboardService={dashboardService}
            licenciasService={licenciasService}
            empleadosService={empleadosService}
            nombreUsuario={usuario.nombre}
            onNavegarLicencias={() => {
              setLicenciaIdSeleccionada(undefined);
              setFiltroLicenciasInicial('todas');
              setVista({ tipo: 'catalogo' });
              setPestanaActiva('licencias');
            }}
            onNavegarLicenciasConFiltro={(filtro) => {
              setLicenciaIdSeleccionada(undefined);
              setFiltroLicenciasInicial(filtro);
              setVista({ tipo: 'catalogo' });
              setPestanaActiva('licencias');
            }}
            onNavegarEmpleados={() => {
              setPestanaActiva('empleados');
            }}
            onRevisarLicencia={(licenciaId, software) => {
              // «Revisar licencia» abre directo la ficha de detalle (HU08 · Escenario 08.02).
              if (licenciaId) {
                setVista({ tipo: 'detalle', id: licenciaId });
              } else {
                setVista({ tipo: 'catalogo' });
                setLicenciaIdSeleccionada(software);
              }
              setPestanaActiva('licencias');
            }}
          />
        )}

        {pestanaActiva === 'licencias' && vista.tipo === 'catalogo' && (
          <LicenciasScreen
            licenciasService={licenciasService}
            licenciaIdInicial={licenciaIdSeleccionada}
            filtroInicial={filtroLicenciasInicial}
            onSeleccionarLicencia={(licencia) => {
              setLicenciaIdSeleccionada(undefined);
              setVista({ tipo: 'detalle', id: licencia.id });
            }}
          />
        )}

        {pestanaActiva === 'licencias' && vista.tipo === 'detalle' && (
          <LicenciaDetalleScreen
            key={`detalle-${vista.id}-${vista.aviso ?? ''}`}
            licenciasService={licenciasService}
            idLicencia={vista.id}
            aviso={vista.aviso}
            onVolver={() => setVista({ tipo: 'catalogo' })}
            onVerAsignados={(lic) => setVista({ tipo: 'asignados', id: lic.id })}
            onAsignar={(lic) => setVista({ tipo: 'asignar', id: lic.id })}
          />
        )}

        {pestanaActiva === 'licencias' && vista.tipo === 'asignados' && (
          <EmpleadosAsignadosScreen
            licenciasService={licenciasService}
            idLicencia={vista.id}
            onVolver={() => setVista({ tipo: 'detalle', id: vista.id })}
            renderLiberar={(empleado, licencia, alLiberar) => (
              <LiberarCupoButton
                licenciasService={licenciasService}
                empleado={empleado}
                licencia={licencia}
                onLiberado={alLiberar}
              />
            )}
          />
        )}

        {pestanaActiva === 'licencias' && vista.tipo === 'asignar' && (
          <AsignarLicenciaScreen
            licenciasService={licenciasService}
            idLicencia={vista.id}
            onVolver={() => setVista({ tipo: 'detalle', id: vista.id })}
            onAsignado={(mensaje) => setVista({ tipo: 'detalle', id: vista.id, aviso: mensaje })}
          />
        )}

        {pestanaActiva === 'empleados' && (
          <EmpleadosScreen
            empleadosService={empleadosService}
            usuario={usuario}
            onCerrarSesion={onCerrarSesion}
            cerrandoSesion={cerrandoSesion}
          />
        )}
      </View>

      <BottomBar
        pestanaActiva={pestanaActiva}
        onSeleccionarPestana={seleccionarPestana}
      />

      {/* Aviso explícito cuando falla POST /api/auth/logout-global */}
      {Boolean(errorLogout) && (
        <Modal
          transparent
          animationType="fade"
          visible={Boolean(errorLogout)}
          onRequestClose={onDescartarErrorLogout}
          testID="modal-error-logout-global"
        >
          <View style={styles.modalBackdrop}>
            <View
              style={styles.modalCard}
              accessibilityViewIsModal
              accessibilityRole="alert"
              testID="alerta-error-logout-global"
            >
              <View style={styles.modalIconCircle}>
                <WifiOffIcon color="#9C2E24" size={24} />
              </View>
              <Text style={styles.modalTitle} accessibilityRole="header">
                No se pudo revocar la sesión global
              </Text>
              <Text style={styles.modalMessage}>{errorLogout}</Text>

              <TouchableOpacity
                style={styles.primaryModalBtn}
                onPress={onReintentarLogout ?? onCerrarSesion}
                disabled={cerrandoSesion}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Reintentar cierre global"
                testID="boton-reintentar-logout-global"
              >
                {cerrandoSesion ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryModalBtnText}>Reintentar cierre global</Text>
                )}
              </TouchableOpacity>

              {onConfirmarCierreLocal && (
                <TouchableOpacity
                  style={styles.localLogoutBtn}
                  onPress={onConfirmarCierreLocal}
                  disabled={cerrandoSesion}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar sesión solo en este dispositivo"
                  testID="boton-confirmar-cierre-local"
                >
                  <Text style={styles.localLogoutBtnText}>
                    Cerrar sesión solo en este dispositivo
                  </Text>
                </TouchableOpacity>
              )}

              {onDescartarErrorLogout && (
                <TouchableOpacity
                  style={styles.cancelModalBtn}
                  onPress={onDescartarErrorLogout}
                  disabled={cerrandoSesion}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar cierre de sesión"
                >
                  <Text style={styles.cancelModalBtnText}>Cancelar</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
};

export default HomeScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F8F6',
    // SafeAreaView de RN no reserva la barra de estado en Android; en web se evita el notch simulado.
    paddingTop: Platform.select({ android: StatusBar.currentHeight ?? 24, web: 24, default: 0 }),
  },
  content: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 56, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
  },
  modalIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FDECE9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F382A',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 13,
    color: '#61746A',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  primaryModalBtn: {
    width: '100%',
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#107C41',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryModalBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  localLogoutBtn: {
    width: '100%',
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#FDECE9',
    borderWidth: 1,
    borderColor: '#F5C2BC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  localLogoutBtnText: {
    color: '#9C2E24',
    fontSize: 13,
    fontWeight: '700',
  },
  cancelModalBtn: {
    width: '100%',
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelModalBtnText: {
    color: '#61746A',
    fontSize: 13,
    fontWeight: '600',
  },
});
