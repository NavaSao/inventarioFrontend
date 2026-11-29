import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { SessionUser } from '../../auth/models/types';
import {
  EditIcon,
  LogoutIcon,
  SearchIcon,
  UserOffIcon,
  UsersIcon,
  WifiOffIcon,
} from '../../../shared/components/Icons';
import { FiltroActivoEmpleado, IEmpleadosService } from '../models/types';
import { useEmpleadosViewModel } from '../viewmodels/useEmpleadosViewModel';
import { EmpleadoFormModal } from './EmpleadoFormModal';
import { DesactivarEmpleadoModal } from './DesactivarEmpleadoModal';

export interface EmpleadosScreenProps {
  readonly empleadosService?: IEmpleadosService;
  readonly usuario?: SessionUser;
  readonly onCerrarSesion?: () => void;
  readonly cerrandoSesion?: boolean;
  readonly debounceMs?: number;
}

const colores = {
  forest: '#0F382A',
  emerald: '#107C41',
  mint: '#D1FAE5',
  mintLight: '#ECFDF5',
  surface: '#F6F8F6',
  blanco: '#FFFFFF',
  muted: '#61746A',
  sub: '#82938B',
  borde: '#D9E3DC',
  bordeCard: '#E6EBE7',
  activoBg: '#D1FAE5',
  activoTexto: '#107C41',
  inactivoBg: '#FEE2E2',
  inactivoTexto: '#B91C1C',
  errorBg: '#FDECE9',
  errorTexto: '#9C2E24',
};

const fuentes = { Inter_400Regular, Inter_600SemiBold, Inter_700Bold };

const FILTROS_ESTADO: Array<{ id: FiltroActivoEmpleado; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'activos', label: 'Activos' },
  { id: 'inactivos', label: 'Inactivos' },
];

export const EmpleadosScreen: React.FC<EmpleadosScreenProps> = ({
  empleadosService,
  usuario,
  onCerrarSesion,
  cerrandoSesion = false,
  debounceMs = 300,
}) => {
  const [fuentesListas] = useFonts(fuentes);
  const regular = fuentesListas ? styles.interRegular : undefined;
  const semibold = fuentesListas ? styles.interSemibold : styles.semibold;
  const bold = fuentesListas ? styles.interBold : styles.bold;

  const vm = useEmpleadosViewModel(empleadosService, debounceMs);

  const hayFiltrosActivos =
    vm.busqueda.trim().length > 0 ||
    vm.departamentoFiltro.trim().length > 0 ||
    vm.filtroActivo !== 'todos';

  const inicialesDe = (nombre: string): string => {
    const partes = nombre.trim().split(/\s+/).filter(Boolean);
    if (partes.length >= 2) {
      return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
    }
    return (nombre.trim().substring(0, 2) || 'EM').toUpperCase();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header principal */}
        <View style={styles.headerRow}>
          <View style={styles.headerTitleCol}>
            <Text style={[styles.title, bold]} accessibilityRole="header">
              Empleados
            </Text>
            <Text style={[styles.subtitle, regular]}>
              Directorio de personal y licencias asignadas
            </Text>
          </View>
          <TouchableOpacity
            style={styles.newButton}
            onPress={vm.abrirModalCrear}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Registrar nuevo empleado"
            testID="boton-nuevo-empleado"
          >
            <Text style={[styles.newButtonText, bold]}>+ Nuevo</Text>
          </TouchableOpacity>
        </View>

        {/* Tarjeta de identidad del administrador y Cierre de Sesión Global */}
        {usuario && (
          <View style={styles.adminStrip} testID="tarjeta-sesion-admin">
            <View style={styles.adminInfo}>
              <View style={styles.adminBadge}>
                <Text style={[styles.adminBadgeText, bold]}>ADMINISTRADOR</Text>
              </View>
              <Text style={[styles.adminName, semibold]} numberOfLines={1}>
                {usuario.nombre}
              </Text>
              <Text style={[styles.adminEmail, regular]} numberOfLines={1}>
                {usuario.correo}
              </Text>
            </View>
            {onCerrarSesion && (
              <TouchableOpacity
                style={[styles.logoutChip, cerrandoSesion && styles.logoutChipDisabled]}
                onPress={onCerrarSesion}
                disabled={cerrandoSesion}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Cerrar sesión global"
                accessibilityState={{ busy: cerrandoSesion, disabled: cerrandoSesion }}
                testID="boton-logout-global-empleados"
              >
                {cerrandoSesion ? (
                  <ActivityIndicator size="small" color={colores.blanco} />
                ) : (
                  <>
                    <LogoutIcon color={colores.blanco} size={15} />
                    <Text style={[styles.logoutChipText, bold]}>Cerrar sesión</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Buscador con debounce (300 ms) */}
        <View style={styles.searchContainer}>
          <SearchIcon size={18} color={colores.emerald} />
          <TextInput
            style={[styles.searchInput, regular]}
            placeholder="Buscar por nombre, departamento o cargo"
            placeholderTextColor={colores.sub}
            value={vm.busqueda}
            onChangeText={vm.setBusqueda}
            accessibilityLabel="Buscar empleados"
            testID="input-buscar-empleados"
          />
          {vm.busqueda.length > 0 && (
            <TouchableOpacity
              onPress={() => vm.setBusqueda('')}
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda"
              style={styles.clearSearchBtn}
            >
              <Text style={styles.clearSearchText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filtros combinables: Estado (activo) */}
        <View style={styles.filterRow}>
          {FILTROS_ESTADO.map((item) => {
            const activo = vm.filtroActivo === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.filterChip, activo && styles.filterChipActive]}
                onPress={() => vm.setFiltroActivo(item.id)}
                activeOpacity={0.8}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
                testID={`filtro-estado-${item.id}`}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    activo ? [styles.filterChipTextActive, bold] : [styles.filterChipTextInactive, semibold],
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Filtro combinable por Departamento */}
        {vm.departamentosDisponibles.length > 0 && (
          <View style={styles.deptWrapper}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.deptScroll}
            >
              <TouchableOpacity
                style={[
                  styles.deptChip,
                  vm.departamentoFiltro === '' && styles.deptChipActive,
                ]}
                onPress={() => vm.setDepartamentoFiltro('')}
                accessibilityRole="button"
                accessibilityState={{ selected: vm.departamentoFiltro === '' }}
              >
                <Text
                  style={[
                    styles.deptChipText,
                    vm.departamentoFiltro === ''
                      ? [styles.deptChipTextActive, semibold]
                      : regular,
                  ]}
                >
                  Todos los deptos
                </Text>
              </TouchableOpacity>
              {vm.departamentosDisponibles.map((depto) => {
                const seleccionado = vm.departamentoFiltro === depto;
                return (
                  <TouchableOpacity
                    key={depto}
                    style={[styles.deptChip, seleccionado && styles.deptChipActive]}
                    onPress={() => vm.setDepartamentoFiltro(seleccionado ? '' : depto)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: seleccionado }}
                    testID={`filtro-depto-${depto}`}
                  >
                    <Text
                      style={[
                        styles.deptChipText,
                        seleccionado ? [styles.deptChipTextActive, semibold] : regular,
                      ]}
                    >
                      {depto}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Banner de confirmación o advertencia (registro + confirmación real de correo, edición o desactivación) */}
        {vm.avisoExito && (
          <View
            style={[
              styles.successBanner,
              vm.avisoTipo === 'advertencia' && styles.warningBanner,
            ]}
            accessibilityRole="alert"
            testID={
              vm.avisoTipo === 'advertencia'
                ? 'banner-advertencia-empleados'
                : 'banner-exito-empleados'
            }
          >
            <Text
              style={[
                styles.successBannerText,
                semibold,
                vm.avisoTipo === 'advertencia' && styles.warningBannerText,
              ]}
            >
              {vm.avisoExito}
            </Text>
            <TouchableOpacity
              onPress={vm.descartarAvisoExito}
              accessibilityRole="button"
              accessibilityLabel="Cerrar aviso"
              style={styles.dismissSuccessBtn}
            >
              <Text
                style={[
                  styles.dismissSuccessText,
                  vm.avisoTipo === 'advertencia' && styles.warningBannerText,
                ]}
              >
                ✕
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Contador de resultados */}
        <View style={styles.counterRow}>
          <View style={styles.counterDot} />
          <Text style={[styles.counterText, semibold]}>
            {vm.empleados.length}{' '}
            {vm.empleados.length === 1 ? 'empleado' : 'empleados'}
          </Text>
          {hayFiltrosActivos && (
            <TouchableOpacity onPress={vm.limpiarFiltros} accessibilityRole="button">
              <Text style={[styles.clearFiltersLink, semibold]}>Limpiar filtros</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Listado con pull-to-refresh, cargando, error y vacío */}
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={vm.refrescando}
              onRefresh={vm.refrescar}
              tintColor={colores.emerald}
            />
          }
        >
          {vm.cargando && vm.empleados.length === 0 ? (
            <View style={styles.stateCard} testID="empleados-cargando">
              <ActivityIndicator size="small" color={colores.emerald} />
              <Text style={[styles.stateSub, regular, { marginTop: 10 }]}>
                Cargando directorio de empleados...
              </Text>
            </View>
          ) : vm.errorCarga ? (
            <View style={styles.errorCard} testID="empleados-error">
              <View style={styles.errorIconWrap}>
                <WifiOffIcon color={colores.errorTexto} size={24} />
              </View>
              <Text style={[styles.errorTitle, bold]}>No se pudo cargar empleados</Text>
              <Text style={[styles.errorDesc, regular]}>{vm.errorCarga}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={vm.recargar}
                activeOpacity={0.85}
                accessibilityRole="button"
                testID="boton-reintentar-empleados"
              >
                <Text style={[styles.retryBtnText, bold]}>Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : vm.empleados.length === 0 ? (
            <View style={styles.stateCard} testID="empleados-vacio">
              <View style={styles.emptyIconBox}>
                <UsersIcon color={colores.emerald} size={26} />
              </View>
              <Text style={[styles.stateTitle, semibold]}>No se encontraron empleados</Text>
              <Text style={[styles.stateSub, regular]}>
                {hayFiltrosActivos
                  ? 'Prueba ajustando tu búsqueda o los filtros combinados.'
                  : 'Registra tu primer empleado para comenzar a asignar licencias.'}
              </Text>
              {hayFiltrosActivos && (
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={vm.limpiarFiltros}
                  accessibilityRole="button"
                >
                  <Text style={[styles.secondaryBtnText, semibold]}>Ver todos</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            vm.empleados.map((emp) => (
              <View
                key={emp.idEmpleado || emp.numeroEmpleado}
                style={styles.card}
                testID={`empleado-card-${emp.numeroEmpleado}`}
              >
                <View style={styles.cardTop}>
                  <View style={styles.cardIdentity}>
                    <View
                      style={[
                        styles.avatar,
                        !emp.activo && styles.avatarInactive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.avatarText,
                          bold,
                          !emp.activo && styles.avatarTextInactive,
                        ]}
                      >
                        {inicialesDe(emp.nombre)}
                      </Text>
                    </View>
                    <View style={styles.identityTextCol}>
                      <Text style={[styles.empName, bold]}>{emp.nombre}</Text>
                      <Text style={[styles.empEmail, regular]}>{emp.correo}</Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: emp.activo ? colores.activoBg : colores.inactivoBg },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: emp.activo ? colores.emerald : colores.inactivoTexto },
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusText,
                        bold,
                        { color: emp.activo ? colores.activoTexto : colores.inactivoTexto },
                      ]}
                    >
                      {emp.activo ? 'Activo' : 'Inactivo'}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <View style={styles.codePill}>
                    <Text style={[styles.codeText, bold]}>{emp.numeroEmpleado}</Text>
                  </View>
                  <Text style={[styles.roleText, regular]} numberOfLines={1}>
                    {emp.departamento} · {emp.cargo}
                  </Text>
                </View>

                <View style={styles.cardFooter}>
                  <View style={styles.licensePill}>
                    <Text style={[styles.licensePillText, semibold]}>
                      {emp.licenciasAsignadas === 1
                        ? '1 licencia asignada'
                        : `${emp.licenciasAsignadas} licencias asignadas`}
                    </Text>
                  </View>

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => vm.abrirModalEditar(emp)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar a ${emp.nombre}`}
                      testID={`boton-editar-${emp.numeroEmpleado}`}
                    >
                      <EditIcon color={colores.forest} size={14} />
                      <Text style={[styles.editBtnText, semibold]}>Editar</Text>
                    </TouchableOpacity>

                    {emp.activo && (
                      <TouchableOpacity
                        style={styles.deactivateBtn}
                        onPress={() => vm.abrirModalDesactivar(emp)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={`Desactivar a ${emp.nombre}`}
                        testID={`boton-desactivar-${emp.numeroEmpleado}`}
                      >
                        <UserOffIcon color={colores.inactivoTexto} size={14} />
                        <Text style={[styles.deactivateBtnText, semibold]}>Desactivar</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </View>

      <EmpleadoFormModal
        visible={vm.modalFormularioVisible}
        empleadoEditando={vm.empleadoEditando}
        formulario={vm.formulario}
        guardando={vm.guardando}
        errorFormulario={vm.errorFormulario}
        erroresCampos={vm.erroresCampos}
        onCambiarCampo={vm.actualizarCampoFormulario}
        onGuardar={() => {
          void vm.guardarEmpleado();
        }}
        onCerrar={vm.cerrarModalFormulario}
      />

      <DesactivarEmpleadoModal
        empleado={vm.empleadoADesactivar}
        desactivando={vm.desactivando}
        errorDesactivar={vm.errorDesactivar}
        onConfirmar={() => {
          void vm.confirmarDesactivacion();
        }}
        onCancelar={vm.cerrarModalDesactivar}
      />
    </SafeAreaView>
  );
};

export default EmpleadosScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colores.surface,
  },
  container: {
    flex: 1,
  },
  interRegular: { fontFamily: 'Inter_400Regular' },
  interSemibold: { fontFamily: 'Inter_600SemiBold' },
  interBold: { fontFamily: 'Inter_700Bold' },
  semibold: { fontWeight: '600' },
  bold: { fontWeight: '700' },

  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 10,
  },
  headerTitleCol: {
    flex: 1,
    paddingRight: 10,
  },
  title: {
    fontSize: 24,
    color: colores.forest,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    color: colores.muted,
    marginTop: 2,
  },
  newButton: {
    backgroundColor: colores.emerald,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  newButtonText: {
    color: colores.blanco,
    fontSize: 13,
  },

  adminStrip: {
    marginHorizontal: 18,
    marginBottom: 12,
    backgroundColor: colores.forest,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  adminInfo: {
    flex: 1,
  },
  adminBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(209, 250, 229, 0.18)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 4,
  },
  adminBadgeText: {
    color: colores.mint,
    fontSize: 9,
    letterSpacing: 0.7,
  },
  adminName: {
    color: colores.blanco,
    fontSize: 14,
  },
  adminEmail: {
    color: '#A7F3D0',
    fontSize: 12,
  },
  logoutChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colores.emerald,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  logoutChipDisabled: {
    opacity: 0.7,
  },
  logoutChipText: {
    color: colores.blanco,
    fontSize: 12,
  },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 18,
    backgroundColor: colores.blanco,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colores.borde,
    paddingHorizontal: 12,
    minHeight: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colores.forest,
    paddingVertical: 8,
  },
  clearSearchBtn: {
    padding: 4,
  },
  clearSearchText: {
    fontSize: 13,
    color: colores.muted,
  },

  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    marginTop: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: colores.blanco,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  filterChipActive: {
    backgroundColor: colores.forest,
    borderColor: colores.forest,
  },
  filterChipText: {
    fontSize: 12,
  },
  filterChipTextActive: {
    color: colores.blanco,
  },
  filterChipTextInactive: {
    color: colores.muted,
  },

  deptWrapper: {
    marginTop: 8,
  },
  deptScroll: {
    paddingHorizontal: 18,
    gap: 8,
  },
  deptChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colores.blanco,
    borderWidth: 1,
    borderColor: colores.bordeCard,
  },
  deptChipActive: {
    backgroundColor: colores.mintLight,
    borderColor: colores.emerald,
  },
  deptChipText: {
    fontSize: 12,
    color: colores.muted,
  },
  deptChipTextActive: {
    color: colores.emerald,
  },

  successBanner: {
    marginHorizontal: 18,
    marginTop: 10,
    backgroundColor: colores.mintLight,
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  warningBanner: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  successBannerText: {
    flex: 1,
    fontSize: 12,
    color: colores.forest,
    lineHeight: 17,
  },
  warningBannerText: {
    color: '#92400E',
  },
  dismissSuccessBtn: {
    padding: 4,
  },
  dismissSuccessText: {
    fontSize: 13,
    color: colores.forest,
    fontWeight: '700',
  },

  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginTop: 10,
    marginBottom: 8,
    gap: 8,
  },
  counterDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colores.emerald,
  },
  counterText: {
    fontSize: 12,
    color: colores.muted,
    flex: 1,
  },
  clearFiltersLink: {
    fontSize: 12,
    color: colores.emerald,
  },

  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 12,
  },

  stateCard: {
    backgroundColor: colores.blanco,
    borderRadius: 18,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colores.bordeCard,
    marginTop: 8,
  },
  emptyIconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colores.mintLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  stateTitle: {
    fontSize: 16,
    color: colores.forest,
    marginBottom: 6,
  },
  stateSub: {
    fontSize: 13,
    color: colores.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  secondaryBtn: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: colores.mintLight,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  secondaryBtnText: {
    fontSize: 13,
    color: colores.emerald,
  },

  errorCard: {
    backgroundColor: colores.blanco,
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F5C2BC',
    marginTop: 8,
  },
  errorIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colores.errorBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  errorTitle: {
    fontSize: 16,
    color: colores.forest,
    marginBottom: 6,
  },
  errorDesc: {
    fontSize: 13,
    color: colores.muted,
    textAlign: 'center',
    marginBottom: 14,
  },
  retryBtn: {
    backgroundColor: colores.emerald,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryBtnText: {
    color: colores.blanco,
    fontSize: 13,
  },

  card: {
    backgroundColor: colores.blanco,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: colores.bordeCard,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colores.mintLight,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInactive: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  avatarText: {
    fontSize: 14,
    color: colores.forest,
  },
  avatarTextInactive: {
    color: '#64748B',
  },
  identityTextCol: {
    flex: 1,
  },
  empName: {
    fontSize: 15,
    color: colores.forest,
  },
  empEmail: {
    fontSize: 12,
    color: colores.muted,
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
  },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  codePill: {
    backgroundColor: colores.surface,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  codeText: {
    fontSize: 11,
    color: colores.forest,
    letterSpacing: 0.4,
  },
  roleText: {
    flex: 1,
    fontSize: 12,
    color: colores.muted,
  },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colores.bordeCard,
    gap: 8,
  },
  licensePill: {
    backgroundColor: colores.mintLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  licensePillText: {
    fontSize: 11,
    color: colores.emerald,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colores.surface,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  editBtnText: {
    fontSize: 12,
    color: colores.forest,
  },
  deactivateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colores.inactivoBg,
  },
  deactivateBtnText: {
    fontSize: 12,
    color: colores.inactivoTexto,
  },
});
