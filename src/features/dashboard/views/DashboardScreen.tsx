import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { AlertaVencimiento, IDashboardAlertsReadRepository } from '../models/types';
import { DashboardService } from '../services/DashboardService';
import { useDashboardAlertsViewModel } from '../viewmodels/useDashboardAlertsViewModel';
import { useDashboardResumenViewModel } from '../viewmodels/useDashboardResumenViewModel';
import { LicenciasService } from '../../licencias/services/LicenciasService';
import { FiltroPestana, Licencia } from '../../licencias/models/types';
import { IEmpleadosService } from '../../empleados/models/types';
import {
  AppIconBadge,
  BellIcon,
  ClockIcon,
  DocumentIcon,
  PlusIcon,
  SearchIcon,
  ShieldIcon,
  SparkleIcon,
  UsersIcon,
  WifiOffIcon,
  ZapIcon,
} from '../../../shared/components/Icons';

import { PhoneModalFrame } from '../../../shared/components/PhoneModalFrame';
export interface DashboardScreenProps {
  readonly dashboardService?: DashboardService;
  readonly alertsRepository?: IDashboardAlertsReadRepository;
  readonly licenciasService?: LicenciasService;
  readonly empleadosService?: IEmpleadosService;
  readonly nombreUsuario?: string;
  readonly onNavegarLicencias?: () => void;
  readonly onNavegarLicenciasConFiltro?: (filtro: FiltroPestana) => void;
  readonly onNavegarEmpleados?: () => void;
  readonly onRevisarLicencia?: (licenciaId?: string, software?: string) => void;
}

export const colores = {
  // Paleta Oficial AssetOps (Figma): Forest, Emerald, Menta
  forest: '#0F382A',
  forestDark: '#09261C',
  forestLight: '#164E3A',
  emerald: '#107C41',
  emeraldLight: '#10B981',
  mint: '#D1FAE5',
  mintLight: '#ECFDF5',
  mintBorder: '#A7F3D0',
  background: '#F6F8F6',
  cardBg: '#FFFFFF',
  textDark: '#0F382A',
  textMuted: '#61746A',
  textSub: '#8D9F95',
  bordeCard: '#E8EFEA',
  bordeSutil: '#D9E3DC',
  // Semánticos
  ambarBg: '#FEF3C7',
  ambarBorde: '#FDE68A',
  ambarTexto: '#B45309',
  ambarBadge: '#FFFBEB',
  errorBg: '#FDECE9',
  errorTexto: '#9C2E24',
};

const fuentes = { Inter_400Regular, Inter_600SemiBold, Inter_700Bold };

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  dashboardService,
  alertsRepository,
  licenciasService,
  empleadosService,
  nombreUsuario,
  onNavegarLicencias,
  onNavegarLicenciasConFiltro,
  onNavegarEmpleados,
  onRevisarLicencia,
}) => {
  const [fuentesListas] = useFonts(fuentes);
  const [modalActividadVisible, setModalActividadVisible] = useState(false);
  const [modalAlertasVisible, setModalAlertasVisible] = useState(false);
  const [errorDescartado, setErrorDescartado] = useState(false);
  const [empleadosResumen, setEmpleadosResumen] = useState<{ activos: number; inactivos: number } | null>(null);

  useEffect(() => {
    let cancelado = false;
    if (!empleadosService) {
      setEmpleadosResumen(null);
      return;
    }
    empleadosService
      .listarEmpleados()
      .then((lista) => {
        if (cancelado) return;
        const activos = lista.filter((e) => e.activo).length;
        const inactivos = lista.length - activos;
        setEmpleadosResumen({ activos, inactivos });
      })
      .catch(() => {
        if (!cancelado) setEmpleadosResumen(null);
      });
    return () => {
      cancelado = true;
    };
  }, [empleadosService]);

  const resumenVm = useDashboardResumenViewModel(dashboardService, licenciasService);
  const alertsVm = useDashboardAlertsViewModel({
    alertsRepository: alertsRepository ?? dashboardService,
    onNavigateToLicense: (licenciaId, software) => {
      if (onRevisarLicencia) {
        onRevisarLicencia(licenciaId, software);
      } else if (onNavegarLicencias) {
        onNavegarLicencias();
      }
    },
  });

  const estadoCarga =
    alertsVm.errorConexion || resumenVm.estadoCarga === 'error_conexion'
      ? 'error_conexion'
      : alertsVm.cargando || resumenVm.estadoCarga === 'cargando'
      ? 'cargando'
      : 'exito';
  const errorMensaje = alertsVm.errorMensaje || resumenVm.errorMensaje;
  const refrescando = alertsVm.refrescando || resumenVm.refrescando;

  const handleRetry = () => {
    setErrorDescartado(false);
    void alertsVm.onRetry();
    void resumenVm.recargar();
  };

  const onRefresh = () => {
    setErrorDescartado(false);
    void alertsVm.onRefresh();
    void resumenVm.refrescar();
  };

  const regular = fuentesListas ? styles.interRegular : undefined;
  const semibold = fuentesListas ? styles.interSemibold : styles.semibold;
  const bold = fuentesListas ? styles.interBold : styles.bold;

  // Formato de fecha actual en español
  const fechaHoyFormateada = (() => {
    const ahora = new Date();
    const opciones: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    };
    const f = ahora.toLocaleDateString('es-ES', opciones);
    return f.charAt(0).toUpperCase() + f.slice(1);
  })();

  const saludo = nombreUsuario
    ? `Hola, ${nombreUsuario.split(' ')[0]}`
    : 'Hola, administradora';

  const { metricas, actividadReciente } = resumenVm.datos;
  const vencimientosMenos30Dias: AlertaVencimiento[] = alertsVm.alertas;
  const licencias = resumenVm.licencias;
  const hayDiferenciaCupos = metricas.cuposLibres > metricas.cuposAsignables;

  // Salud de contratos calculada a partir de las licencias reales del backend
  const totalContratos = licencias.length;
  const vigentesCount = licencias.filter((l) => l.estado === 'vigente').length;
  const porVencerCount = licencias.filter((l) => l.estado === 'por_vencer').length;
  const licenciasVencidas = licencias.filter((l) => l.estado === 'vencida');
  const vencidasCount = licenciasVencidas.length;
  const totalNotificaciones = vencimientosMenos30Dias.length + vencidasCount;

  const abrirFiltroLicencias = (filtro: FiltroPestana) => {
    if (onNavegarLicenciasConFiltro) {
      onNavegarLicenciasConFiltro(filtro);
    } else if (onNavegarLicencias) {
      onNavegarLicencias();
    }
  };

  // Software en uso calculado a partir de las licencias reales del backend
  const softwareEnUso = licencias.slice(0, 5).map((lic) => {
    const color =
      lic.estado === 'vencida'
        ? '#DC2626'
        : lic.estado === 'por_vencer'
        ? '#D97706'
        : colores.emerald;
    return {
      id: lic.id,
      nombre: lic.software,
      estado: lic.estado,
      ocupados: lic.cuposAsignados,
      total: lic.cuposContratados || 1,
      color,
    };
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refrescando} onRefresh={onRefresh} tintColor={colores.emerald} />
        }
      >
        {/* Header Superior Corporativo */}
        <View style={styles.headerRow}>
          <View style={styles.headerProfile}>
            <View style={styles.avatarCircle}>
              <Text style={[styles.avatarText, bold]}>
                {(nombreUsuario || 'US').substring(0, 2).toUpperCase()}
              </Text>
            </View>
            <View>
              <Text style={[styles.headerFecha, semibold]}>{fechaHoyFormateada.toUpperCase()}</Text>
              <Text style={[styles.saludo, bold]} accessibilityRole="header">
                {saludo}
              </Text>
            </View>
          </View>

          <View style={styles.headerRightActions}>
            <TouchableOpacity
              style={styles.headerSquircleBtn}
              onPress={onNavegarLicencias}
              activeOpacity={0.8}
              accessibilityLabel="Buscar licencias"
            >
              <SearchIcon color={colores.forest} size={18} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.headerSquircleBtn}
              onPress={() => setModalAlertasVisible(true)}
              activeOpacity={0.8}
              accessibilityLabel="Notificaciones"
              accessibilityRole="button"
              testID="boton-notificaciones"
            >
              <BellIcon color={colores.forest} size={18} />
              {totalNotificaciones > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={[styles.notificationBadgeText, bold]}>
                    {totalNotificaciones > 9 ? '9+' : totalNotificaciones}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Banner de Estado: Cargando */}
        {estadoCarga === 'cargando' && (
          <View style={styles.loadingBanner} testID="estado-cargando">
            <ActivityIndicator size="small" color={colores.emerald} />
            <Text style={[styles.loadingTextSmall, regular]}>
              Sincronizando métricas de tu organización...
            </Text>
          </View>
        )}

        {/* Estado de Error de Conexión */}
        {estadoCarga === 'error_conexion' && !errorDescartado && (
          <View style={styles.errorCardContainer} testID="estado-error-conexion">
            <View style={styles.errorCard}>
              <View style={styles.errorIconWrap}>
                <WifiOffIcon color={colores.errorTexto} size={24} />
              </View>
              <Text style={[styles.errorTitle, bold]}>Fallo de conexión</Text>
              <Text style={[styles.errorDescription, regular]}>
                {errorMensaje || 'No se pudo contactar al servidor. Comprueba tu conexión a internet.'}
              </Text>

              <TouchableOpacity
                style={styles.retryButton}
                onPress={handleRetry}
                activeOpacity={0.85}
                accessibilityRole="button"
                testID="boton-reintentar"
              >
                <Text style={[styles.retryButtonText, bold]}>Reintentar conexión</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.dismissButton}
                onPress={() => setErrorDescartado(true)}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={[styles.dismissButtonText, semibold]}>Ocultar aviso y ver métricas</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Hero Card Forest Elegante (#0F382A) con Profundidad Visual y Barra de Uso */}
        <View style={styles.heroCard} testID="tarjeta-metricas">
          {/* Capas decorativas sutiles de luz esmeralda */}
          <View style={styles.heroGlowTopRight} pointerEvents="none" />
          <View style={styles.heroGlowBottomLeft} pointerEvents="none" />

          <View style={styles.heroTopRow}>
            <View style={styles.heroLeftCol}>
              <View style={styles.heroTagBadge}>
                <SparkleIcon color={colores.mint} size={13} />
                <Text style={[styles.heroTagText, bold]}>TU INVENTARIO, AL DÍA</Text>
              </View>

              <Text style={[styles.metricHero, bold]} testID="texto-cupos-totales">
                {metricas.cuposTotales} puestos de software
              </Text>

              <Text style={[styles.metricSubtitle, regular]}>
                {metricas.aplicacionesActivas} aplicaciones en tu organización
              </Text>
            </View>

            {/* Widget Circular Frosted Glass */}
            <View style={styles.donutWidget}>
              <View style={styles.donutRing}>
                <View style={styles.donutCenterCircle}>
                  <Text style={[styles.donutNumber, bold]}>
                    {metricas.porcentajeUso}%
                  </Text>
                  <Text style={[styles.donutLabel, semibold]}>en uso</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Barra lineal de ocupación real */}
          <View style={styles.heroProgressWrap}>
            <View style={styles.heroProgressTrack}>
              <View
                style={[
                  styles.heroProgressFill,
                  { width: `${Math.min(100, Math.max(0, metricas.porcentajeUso))}%` },
                ]}
              />
            </View>
            <View style={styles.heroStatusBar}>
              <View style={styles.heroStatusDot} />
              <Text style={[styles.heroStatusText, semibold]}>
                {metricas.cuposOcupados} ocupados · {metricas.cuposAsignables} asignables
              </Text>
            </View>
          </View>
        </View>

        {/* 2 Columnas Bento con Contraste Visual: Asignados (Blanco) y Disponibles (Menta) */}
        <View style={styles.metricsTwoCol}>
          {/* Tarjeta Asignados */}
          <TouchableOpacity
            style={styles.subMetricCard}
            onPress={() => abrirFiltroLicencias('todas')}
            activeOpacity={0.85}
          >
            <View style={[styles.cardAccentBar, { backgroundColor: colores.emerald }]} />
            <View style={styles.subMetricTop}>
              <Text style={[styles.subMetricTitle, semibold]}>Puestos activos</Text>
              <View style={[styles.subMetricIconBox, { backgroundColor: colores.mintLight }]}>
                <UsersIcon color={colores.emerald} size={15} />
              </View>
            </View>
            <Text style={[styles.splitValue, bold]} testID="texto-cupos-ocupados">
              {metricas.cuposOcupados} Asignados
            </Text>
            <View style={styles.miniProgressTrack}>
              <View
                style={[
                  styles.miniProgressFill,
                  { width: `${Math.min(100, Math.max(0, metricas.porcentajeUso))}%` },
                ]}
              />
            </View>
            <Text style={[styles.splitSub, regular]}>
              {metricas.porcentajeUso}% de capacidad ocupada
            </Text>
          </TouchableOpacity>

          {/* Tarjeta Disponibles (Superficie Menta suave para contraste Bento) */}
          <TouchableOpacity
            style={[styles.subMetricCard, styles.subMetricCardMint]}
            onPress={() => abrirFiltroLicencias('vigente')}
            activeOpacity={0.85}
          >
            <View style={[styles.cardAccentBar, { backgroundColor: colores.forest }]} />
            <View style={styles.subMetricTop}>
              <Text style={[styles.subMetricTitle, semibold, { color: colores.forest }]}>
                Disponibilidad
              </Text>
              <View style={[styles.subMetricIconBox, { backgroundColor: '#FFFFFF' }]}>
                <ZapIcon color={colores.emerald} size={15} />
              </View>
            </View>
            <Text style={[styles.splitValue, bold]} testID="texto-cupos-asignables">
              {metricas.cuposAsignables} Disponibles
            </Text>
            <View style={styles.disponiblePill}>
              <Text style={[styles.disponiblePillText, semibold]}>En contratos vigentes</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Tarjeta compacta de Equipo / Empleados (conectada a EmpleadosService) */}
        {empleadosResumen !== null && (
          <TouchableOpacity
            style={styles.equipoCard}
            onPress={onNavegarEmpleados}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Ver directorio de empleados"
          >
            <View style={styles.equipoIconBox}>
              <UsersIcon color="#FFFFFF" size={18} />
            </View>
            <View style={styles.equipoTextCol}>
              <Text style={[styles.equipoTitle, bold]}>
                {empleadosResumen.activos}{' '}
                {empleadosResumen.activos === 1 ? 'empleado activo' : 'empleados activos'}
              </Text>
              <Text style={[styles.equipoSub, regular]}>
                {empleadosResumen.inactivos > 0
                  ? `${empleadosResumen.inactivos} inactivos · Gestionar directorio`
                  : 'Directorio de colaboradores sincronizado'}
              </Text>
            </View>
            <View style={styles.equipoActionPill}>
              <Text style={[styles.equipoActionPillText, bold]}>Ver →</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Tooltip de distinción obligatoria de Cupos */}
        {hayDiferenciaCupos && (
          <View style={styles.tooltipCuposCard} testID="texto-auxiliar-cupos">
            <View style={styles.tooltipDot} />
            <Text style={[styles.tooltipCuposText, regular]}>
              {metricas.cuposLibres} libres en total ({metricas.cuposAsignables} asignables en contratos vigentes)
            </Text>
          </View>
        )}

        {/* SECCIÓN: Barra de Salud de Contratos (Vigentes / Por vencer / Vencidas) */}
        {totalContratos > 0 && (
          <View style={styles.chartSectionCard} testID="tarjeta-salud-contratos">
            <View style={styles.chartHeaderRow}>
              <View>
                <Text style={[styles.chartSectionCategory, regular]}>Salud de contratos</Text>
                <View style={styles.chartMainMetricRow}>
                  <Text style={[styles.chartMainValue, bold]}>{totalContratos}</Text>
                  <Text style={[styles.chartMainUnit, regular]}>
                    {totalContratos === 1 ? 'contrato registrado' : 'contratos registrados'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.chartActionBtn}
                onPress={() => abrirFiltroLicencias('todas')}
                activeOpacity={0.7}
              >
                <Text style={[styles.chartActionBtnText, bold]}>Ver todas</Text>
              </TouchableOpacity>
            </View>

            {/* Barra segmentada proporcional */}
            <View style={styles.saludBarTrack}>
              {vigentesCount > 0 && (
                <View
                  style={[
                    styles.saludSegment,
                    { flex: vigentesCount, backgroundColor: colores.emerald },
                  ]}
                />
              )}
              {porVencerCount > 0 && (
                <View
                  style={[
                    styles.saludSegment,
                    { flex: porVencerCount, backgroundColor: '#D97706' },
                  ]}
                />
              )}
              {vencidasCount > 0 && (
                <View
                  style={[
                    styles.saludSegment,
                    { flex: vencidasCount, backgroundColor: '#DC2626' },
                  ]}
                />
              )}
            </View>

            {/* 3 Píldoras interactivas por estado */}
            <View style={styles.saludPillsRow}>
              <TouchableOpacity
                style={[styles.saludPill, { backgroundColor: colores.mintLight, borderColor: colores.mintBorder }]}
                onPress={() => abrirFiltroLicencias('vigente')}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Vigentes: ${vigentesCount}`}
              >
                <View style={styles.saludPillHeader}>
                  <View style={[styles.saludDot, { backgroundColor: colores.emerald }]} />
                  <Text style={[styles.saludPillCount, bold, { color: colores.emerald }]}>
                    {vigentesCount}
                  </Text>
                </View>
                <Text style={[styles.saludPillLabel, semibold, { color: colores.forest }]}>
                  Vigentes
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saludPill, { backgroundColor: colores.ambarBadge, borderColor: colores.ambarBorde }]}
                onPress={() => abrirFiltroLicencias('por_vencer')}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Por vencer: ${porVencerCount}`}
              >
                <View style={styles.saludPillHeader}>
                  <View style={[styles.saludDot, { backgroundColor: '#D97706' }]} />
                  <Text style={[styles.saludPillCount, bold, { color: colores.ambarTexto }]}>
                    {porVencerCount}
                  </Text>
                </View>
                <Text style={[styles.saludPillLabel, semibold, { color: colores.ambarTexto }]}>
                  Por vencer
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saludPill, { backgroundColor: colores.errorBg, borderColor: '#FECACA' }]}
                onPress={() => abrirFiltroLicencias('vencida')}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Vencidas: ${vencidasCount}`}
              >
                <View style={styles.saludPillHeader}>
                  <View style={[styles.saludDot, { backgroundColor: '#DC2626' }]} />
                  <Text style={[styles.saludPillCount, bold, { color: colores.errorTexto }]}>
                    {vencidasCount}
                  </Text>
                </View>
                <Text style={[styles.saludPillLabel, semibold, { color: colores.errorTexto }]}>
                  Vencidas
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Alerta de Vencimiento en tono cálido (#FEF3C7) */}
        {vencimientosMenos30Dias.length > 0 && (
          <View style={styles.alertaCard} testID="tarjeta-alerta-vencimiento">
            {vencimientosMenos30Dias.map((alerta, index) => {
              const esUltima = index === vencimientosMenos30Dias.length - 1;
              return (
                <View
                  key={alerta.id}
                  style={[styles.alertaRow, !esUltima && styles.alertaRowSeparador]}
                >
                  <View style={styles.alertaIconContainer}>
                    <ClockIcon color={colores.ambarTexto} size={20} />
                  </View>
                  <View style={styles.alertaContent}>
                    <View style={styles.alertaPill}>
                      <Text style={[styles.alertaPillText, bold]}>
                        VENCE EN {alerta.diasRestantes} DÍAS
                      </Text>
                    </View>
                    <Text style={[styles.alertaTitulo, bold]}>
                      {alerta.software} vence en {alerta.diasRestantes} días
                    </Text>
                    <Text style={[styles.alertaSubtexto, regular]}>
                      {alerta.cupos} puestos · Renueva antes del {alerta.finVigencia}
                    </Text>
                    <TouchableOpacity
                      onPress={() => alertsVm.onReviewLicense(alerta)}
                      activeOpacity={0.85}
                      style={styles.alertaBoton}
                      accessibilityRole="button"
                      accessibilityLabel="Revisar licencia"
                      testID="boton-revisar-licencia"
                    >
                      <Text style={[styles.alertaBotonTexto, bold]}>Revisar licencia →</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Sección: Software en Uso (se muestra automáticamente al existir licencias) */}
        {softwareEnUso.length > 0 && (
          <View style={styles.softwareSection}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, bold]}>Software en uso</Text>
              <TouchableOpacity onPress={onNavegarLicencias} activeOpacity={0.7}>
                <Text style={[styles.linkVerTodo, bold]}>Ver catálogo</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.softwareList}>
              {softwareEnUso.map((sw) => {
                const pct = Math.round((sw.ocupados / sw.total) * 100);
                return (
                  <TouchableOpacity
                    key={sw.id}
                    style={styles.softwareCard}
                    onPress={() => {
                      if (onRevisarLicencia) {
                        onRevisarLicencia(sw.id, sw.nombre);
                      } else if (onNavegarLicencias) {
                        onNavegarLicencias();
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <AppIconBadge software={sw.nombre} size={44} />
                    <View style={styles.softwareInfoCol}>
                      <View style={styles.softwareTitleRow}>
                        <Text style={[styles.softwareNombre, bold]}>{sw.nombre}</Text>
                        <Text style={[styles.softwarePct, bold, { color: sw.color }]}>
                          {pct}%
                        </Text>
                      </View>
                      <Text style={[styles.softwarePuestos, regular]}>
                        {sw.ocupados} de {sw.total} puestos ocupados
                      </Text>
                      <View style={styles.softwareProgressTrack}>
                        <View
                          style={[
                            styles.softwareProgressFill,
                            { width: `${pct}%`, backgroundColor: sw.color },
                          ]}
                        />
                      </View>
                    </View>
                    <View style={styles.softwareArrowPill}>
                      <Text style={[styles.softwareArrowText, bold]}>→</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Sección: Actividad Reciente */}
        <View style={styles.actividadSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text style={[styles.sectionTitle, bold]}>Actividad reciente</Text>
              <View style={styles.countPill}>
                <Text style={[styles.countPillText, semibold]}>{actividadReciente.length}</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => setModalActividadVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
              testID="boton-ver-todo"
            >
              <Text style={[styles.linkVerTodo, bold]}>Ver todo</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.actividadLista} testID="lista-actividad-reciente">
            {actividadReciente.length === 0 ? (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <Text style={[styles.actividadSubtexto, regular]}>
                  No hay actividad reciente registrada.
                </Text>
              </View>
            ) : (
              actividadReciente.slice(0, 4).map((act, index) => {
                const esAsignacion = act.tipo === 'asignacion';
                const esUltimo = index === Math.min(actividadReciente.length, 4) - 1;
                return (
                  <View
                    key={act.id}
                    style={[styles.actividadItem, esUltimo && styles.actividadItemUltimo]}
                  >
                    <AppIconBadge software={act.software} size={42} />
                    <View style={styles.actividadInfo}>
                      <Text style={[styles.actividadTitulo, semibold]}>{act.titulo}</Text>
                      <Text style={[styles.actividadSubtexto, regular]}>
                        Empleado:{' '}
                        <Text style={styles.empleadoHighlight}>
                          {typeof act.empleado === 'object' && act.empleado !== null
                            ? (act.empleado as any).nombre || (act.empleado as any).correo || 'Empleado'
                            : String(act.empleado || 'Empleado')}
                        </Text>
                      </Text>
                      <Text style={[styles.actividadFecha, regular]}>{act.fecha}</Text>
                    </View>
                    <View
                      style={[
                        styles.statusChip,
                        { backgroundColor: esAsignacion ? colores.mintLight : '#F1F5F9' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusChipText,
                          semibold,
                          { color: esAsignacion ? colores.emerald : colores.textMuted },
                        ]}
                      >
                        {esAsignacion ? 'Asignado' : 'Liberado'}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>

      {/* Modal Historial de Actividad */}
      {modalActividadVisible && (
        <Modal
          visible={modalActividadVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setModalActividadVisible(false)}
          testID="modal-actividad"
        >
          <PhoneModalFrame>
<SafeAreaView style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, bold]}>Historial de Actividad</Text>
                <Text style={[styles.modalSubtitle, regular]}>
                  {actividadReciente.length} eventos registrados en tu tenant
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalActividadVisible(false)}
                style={styles.modalCloseButton}
                accessibilityRole="button"
                testID="boton-cerrar-modal-actividad"
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalContent}>
              {actividadReciente.map((act) => {
                const esAsignacion = act.tipo === 'asignacion';
                return (
                  <View key={act.id} style={styles.modalItem}>
                    <AppIconBadge software={act.software} size={44} />
                    <View style={styles.actividadInfo}>
                      <Text style={[styles.actividadTitulo, semibold]}>{act.titulo}</Text>
                      <Text style={[styles.actividadSubtexto, regular]}>
                        Empleado:{' '}
                      <Text style={styles.empleadoHighlight}>
                        {typeof act.empleado === 'object' && act.empleado !== null
                          ? (act.empleado as any).nombre || (act.empleado as any).correo || 'Empleado'
                          : String(act.empleado || 'Empleado')}
                      </Text>
                      </Text>
                      <Text style={[styles.modalItemFecha, regular]}>{act.fecha}</Text>
                    </View>
                    <View
                      style={[
                        styles.statusChip,
                        { backgroundColor: esAsignacion ? colores.mintLight : '#F1F5F9' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusChipText,
                          semibold,
                          { color: esAsignacion ? colores.emerald : colores.textMuted },
                        ]}
                      >
                        {esAsignacion ? 'Asignado' : 'Liberado'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </SafeAreaView>
</PhoneModalFrame>
        </Modal>
      )}

      {/* Modal Centro de Alertas y Notificaciones */}
      {modalAlertasVisible && (
        <Modal
          visible={modalAlertasVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setModalAlertasVisible(false)}
          testID="modal-notificaciones"
        >
          <PhoneModalFrame>
            <SafeAreaView style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={[styles.modalTitle, bold]}>Centro de Alertas</Text>
                  <Text style={[styles.modalSubtitle, regular]}>
                    {totalNotificaciones === 0
                      ? 'Sin pendientes críticos'
                      : `${totalNotificaciones} ${totalNotificaciones === 1 ? 'aviso requiere' : 'avisos requieren'} atención`}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setModalAlertasVisible(false)}
                  style={styles.modalCloseButton}
                  accessibilityRole="button"
                  testID="boton-cerrar-modal-alertas"
                >
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={styles.modalContent}>
                {totalNotificaciones === 0 ? (
                  <View style={styles.notifEmptyBox}>
                    <View style={styles.notifEmptyIcon}>
                      <ShieldIcon color={colores.emerald} size={26} />
                    </View>
                    <Text style={[styles.notifEmptyTitle, bold]}>Todo al día</Text>
                    <Text style={[styles.notifEmptySub, regular]}>
                      No tienes licencias vencidas ni contratos próximos a vencer en los próximos 30 días.
                    </Text>
                  </View>
                ) : (
                  <>
                    {licenciasVencidas.map((lic) => (
                      <TouchableOpacity
                        key={`venc-${lic.id}`}
                        style={[styles.notifItem, { borderColor: '#FECACA', backgroundColor: '#FFF7F6' }]}
                        onPress={() => {
                          setModalAlertasVisible(false);
                          if (onRevisarLicencia) {
                            onRevisarLicencia(lic.id, lic.software);
                          } else if (onNavegarLicencias) {
                            onNavegarLicencias();
                          }
                        }}
                        activeOpacity={0.85}
                      >
                        <View style={styles.actividadInfo}>
                          <View style={[styles.notifBadge, { backgroundColor: '#FEE2E2' }]}>
                            <Text style={[styles.notifBadgeText, bold, { color: colores.errorTexto }]}>
                              VENCIDA
                            </Text>
                          </View>
                          <Text style={[styles.actividadTitulo, bold]}>{lic.software}</Text>
                          <Text style={[styles.actividadSubtexto, regular]}>
                            {lic.plan} · Venció el {lic.finVigencia}
                          </Text>
                        </View>
                        <View style={styles.softwareArrowPill}>
                          <Text style={[styles.softwareArrowText, bold]}>→</Text>
                        </View>
                      </TouchableOpacity>
                    ))}

                    {vencimientosMenos30Dias.map((alerta) => (
                      <TouchableOpacity
                        key={`prox-${alerta.id}`}
                        style={[styles.notifItem, { borderColor: colores.ambarBorde, backgroundColor: colores.ambarBadge }]}
                        onPress={() => {
                          setModalAlertasVisible(false);
                          alertsVm.onReviewLicense(alerta);
                        }}
                        activeOpacity={0.85}
                      >
                        <View style={styles.actividadInfo}>
                          <View style={[styles.notifBadge, { backgroundColor: '#FDE68A' }]}>
                            <Text style={[styles.notifBadgeText, bold, { color: colores.ambarTexto }]}>
                              VENCE EN {alerta.diasRestantes} DÍAS
                            </Text>
                          </View>
                          <Text style={[styles.actividadTitulo, bold]}>{alerta.software}</Text>
                          <Text style={[styles.actividadSubtexto, regular]}>
                            {alerta.cupos} puestos · Renueva antes del {alerta.finVigencia}
                          </Text>
                        </View>
                        <View style={styles.softwareArrowPill}>
                          <Text style={[styles.softwareArrowText, bold]}>→</Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </>
                )}
              </ScrollView>
            </SafeAreaView>
          </PhoneModalFrame>
        </Modal>
      )}
    </SafeAreaView>
  );
};

export default DashboardScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colores.background,
  },
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 24,
  },
  interRegular: { fontFamily: 'Inter_400Regular' },
  interSemibold: { fontFamily: 'Inter_600SemiBold' },
  interBold: { fontFamily: 'Inter_700Bold' },
  semibold: { fontWeight: '600' },
  bold: { fontWeight: '700' },

  // Header superior
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingTop: 4,
  },
  headerProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colores.forest,
    borderWidth: 2,
    borderColor: colores.mintBorder,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colores.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
  },
  avatarText: {
    color: colores.mint,
    fontSize: 15,
    letterSpacing: 0.4,
  },
  headerGreeting: {
    fontSize: 12,
    color: colores.textMuted,
    lineHeight: 14,
  },
  saludo: {
    fontSize: 20,
    color: colores.forest,
    lineHeight: 24,
    letterSpacing: -0.4,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerSquircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colores.bordeCard,
    position: 'relative',
    shadowColor: '#0F382A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  notificationDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colores.emerald,
    position: 'absolute',
    top: 9,
    right: 9,
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    borderWidth: 2,
    borderColor: colores.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
  },

  // Hero Card Forest (#0F382A)
  headerFecha: {
    fontSize: 10,
    color: colores.emerald,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  heroCard: {
    backgroundColor: colores.forest,
    borderRadius: 28,
    padding: 22,
    marginBottom: 14,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: colores.forest,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.14)',
  },
  heroGlowTopRight: {
    position: 'absolute',
    top: -42,
    right: -32,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(16, 124, 65, 0.42)',
  },
  heroGlowBottomLeft: {
    position: 'absolute',
    bottom: -55,
    left: -35,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(52, 211, 153, 0.12)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroProgressWrap: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  heroProgressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
    marginBottom: 10,
  },
  heroProgressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#34D399',
  },
  equipoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colores.cardBg,
    borderRadius: 22,
    padding: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colores.bordeCard,
    shadowColor: '#0F382A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  equipoIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colores.forest,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  equipoActionPill: {
    backgroundColor: colores.mintLight,
    borderWidth: 1,
    borderColor: colores.mintBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  equipoActionPillText: {
    fontSize: 12,
    color: colores.emerald,
  },
  equipoTextCol: {
    flex: 1,
    marginRight: 8,
  },
  equipoTitle: {
    fontSize: 14,
    color: colores.forest,
  },
  equipoSub: {
    fontSize: 12,
    color: colores.textMuted,
    marginTop: 2,
  },
  notifEmptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  notifEmptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colores.mintLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  notifEmptyTitle: {
    fontSize: 17,
    color: colores.forest,
    marginBottom: 6,
  },
  notifEmptySub: {
    fontSize: 13,
    color: colores.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  notifBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  notifBadgeText: {
    fontSize: 10,
    letterSpacing: 0.4,
  },
  heroLeftCol: {
    flex: 1,
    paddingRight: 10,
  },
  heroTagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  heroTagText: {
    fontSize: 10,
    letterSpacing: 0.8,
    color: colores.mint,
  },
  metricHero: {
    fontSize: 22,
    color: '#FFFFFF',
    lineHeight: 26,
    letterSpacing: -0.4,
    marginBottom: 2,
  },
  metricSubtitle: {
    fontSize: 12,
    color: '#A7F3D0',
    marginBottom: 10,
  },
  heroStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  heroStatusText: {
    fontSize: 11,
    color: '#D1FAE5',
  },

  // Widget Donut Circular Frosted Glass
  donutWidget: {
    width: 84,
    height: 84,
    justifyContent: 'center',
    alignItems: 'center',
  },
  donutRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 5,
    borderColor: '#34D399',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  donutCenterCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutNumber: {
    fontSize: 19,
    color: '#FFFFFF',
    lineHeight: 22,
    letterSpacing: -0.5,
  },
  donutLabel: {
    fontSize: 10,
    color: colores.mint,
    marginTop: 1,
  },

  // 2 Columnas métricas Bento
  metricsTwoCol: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  subMetricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: colores.bordeCard,
    overflow: 'hidden',
    shadowColor: '#0F382A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  subMetricCardMint: {
    backgroundColor: colores.mintLight,
    borderColor: colores.mintBorder,
  },
  cardAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  miniProgressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E8EFEA',
    overflow: 'hidden',
    marginTop: 8,
    marginBottom: 6,
  },
  miniProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colores.emerald,
  },
  disponiblePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
  },
  disponiblePillText: {
    fontSize: 10,
    color: colores.forest,
  },
  subMetricTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  subMetricTitle: {
    fontSize: 12,
    color: colores.textMuted,
  },
  subMetricIconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  splitValue: {
    fontSize: 18,
    color: colores.forest,
    marginBottom: 2,
    letterSpacing: -0.3,
  },
  splitSub: {
    fontSize: 11,
    color: colores.textMuted,
  },

  // Tooltip
  tooltipCuposCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colores.bordeSutil,
  },
  tooltipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colores.emerald,
  },
  tooltipCuposText: {
    fontSize: 11,
    color: colores.textMuted,
    flex: 1,
  },

  // SECCIÓN GRÁFICO DE BARRAS VERTICALES
  chartSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colores.bordeCard,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  chartSectionCategory: {
    fontSize: 12,
    color: colores.textMuted,
    marginBottom: 2,
  },
  chartMainMetricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  chartMainValue: {
    fontSize: 26,
    color: colores.forest,
    letterSpacing: -0.8,
  },
  chartMainUnit: {
    fontSize: 13,
    color: colores.textMuted,
  },
  chartTargetText: {
    fontSize: 11,
    color: colores.textSub,
    marginLeft: 6,
  },
  chartTargetHighlight: {
    color: colores.emerald,
    fontWeight: '600',
  },
  chartActionBtn: {
    backgroundColor: colores.mintLight,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.mintBorder,
  },
  chartActionBtnText: {
    fontSize: 11,
    color: colores.emerald,
  },

  // Contenedor de barras
  barChartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 140,
    paddingTop: 10,
    paddingBottom: 4,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
  },
  barPercentText: {
    fontSize: 10,
    color: colores.textSub,
    marginBottom: 6,
  },
  barPercentTextActive: {
    color: colores.emerald,
    fontWeight: '700',
  },
  barTrack: {
    width: 14,
    height: 100,
    backgroundColor: '#F1F5F9',
    borderRadius: 7,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 7,
  },
  barFillNormal: {
    backgroundColor: '#A7F3D0',
  },
  barFillActive: {
    backgroundColor: colores.emerald,
  },
  barLabelText: {
    fontSize: 11,
    color: colores.textMuted,
    marginTop: 6,
  },
  saludBarTrack: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EEF2F0',
    overflow: 'hidden',
    gap: 3,
    marginBottom: 14,
  },
  saludSegment: {
    height: '100%',
    borderRadius: 4,
  },
  saludPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  saludPill: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  saludPillHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  saludDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  saludPillCount: {
    fontSize: 18,
    letterSpacing: -0.3,
  },
  saludPillLabel: {
    fontSize: 11,
  },
  barLabelTextActive: {
    color: colores.forest,
    fontWeight: '700',
  },

  // 2 Tarjetas Sparklines
  sparklinesGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  sparklineCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: colores.bordeCard,
  },
  sparklineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  sparklineIconBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sparklineTitle: {
    fontSize: 12,
    color: colores.textMuted,
  },
  miniWaveBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 26,
    marginBottom: 8,
  },
  waveBar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  pulseContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 26,
    marginBottom: 8,
    gap: 2,
  },
  pulseLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#A7F3D0',
  },
  pulsePeak: {
    width: 8,
    height: 16,
    borderLeftWidth: 2,
    borderTopWidth: 2,
    borderColor: colores.emerald,
  },
  pulseDrop: {
    width: 8,
    height: 16,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: colores.emerald,
  },
  sparklineNumber: {
    fontSize: 17,
    color: colores.forest,
    letterSpacing: -0.3,
  },
  sparklineSub: {
    fontSize: 10,
    color: colores.textSub,
    marginTop: 1,
  },

  // Alerta (diseño ejecutivo cálido con franja lateral)
  alertaCard: {
    backgroundColor: '#FFFDF7',
    borderRadius: 22,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colores.ambarBorde,
    borderLeftWidth: 4,
    borderLeftColor: '#D97706',
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  alertaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  alertaRowSeparador: {
    paddingBottom: 16,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(180, 83, 9, 0.18)',
  },
  alertaIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FDE68A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  alertaContent: {
    flex: 1,
  },
  alertaPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FDE68A',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  alertaPillText: {
    fontSize: 10,
    color: '#92400E',
    letterSpacing: 0.4,
  },
  alertaTitulo: {
    fontSize: 14,
    color: colores.ambarTexto,
    marginBottom: 2,
  },
  alertaSubtexto: {
    fontSize: 11,
    color: '#92400E',
    marginBottom: 10,
  },
  alertaBoton: {
    alignSelf: 'flex-start',
    backgroundColor: '#D97706',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  alertaBotonTexto: {
    color: '#FFFFFF',
    fontSize: 11,
  },

  // Software en uso
  softwareSection: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    color: colores.forest,
    letterSpacing: -0.3,
  },
  linkVerTodo: {
    fontSize: 12,
    color: colores.emerald,
  },
  softwareList: {
    gap: 10,
  },
  softwareCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: colores.bordeCard,
  },
  softwareInfoCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 12,
  },
  softwareTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  softwareNombre: {
    fontSize: 13,
    color: colores.forest,
  },
  softwarePct: {
    fontSize: 12,
  },
  softwarePuestos: {
    fontSize: 11,
    color: colores.textMuted,
    marginBottom: 6,
  },
  softwareProgressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
  },
  softwareProgressFill: {
    height: '100%',
    borderRadius: 2,
  },
  softwareArrowPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  softwareArrowText: {
    fontSize: 14,
    color: colores.forest,
  },

  // Actividad Reciente
  actividadSection: {
    marginBottom: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countPill: {
    backgroundColor: colores.mintLight,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
  },
  countPillText: {
    fontSize: 11,
    color: colores.emerald,
  },
  actividadLista: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 4,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colores.bordeCard,
  },
  actividadItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  actividadItemUltimo: {
    borderBottomWidth: 0,
  },
  actividadInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  actividadTitulo: {
    fontSize: 13,
    color: colores.forest,
    marginBottom: 1,
  },
  actividadSubtexto: {
    fontSize: 11,
    color: colores.textMuted,
  },
  empleadoHighlight: {
    color: colores.forest,
    fontWeight: '600',
  },
  actividadFecha: {
    fontSize: 10,
    color: colores.textSub,
    marginTop: 2,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusChipText: {
    fontSize: 10,
  },

  // Modal
  modalContainer: {
    flex: 1,
    backgroundColor: colores.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colores.bordeSutil,
    backgroundColor: '#FFFFFF',
  },
  modalTitle: {
    fontSize: 17,
    color: colores.forest,
  },
  modalSubtitle: {
    fontSize: 11,
    color: colores.textMuted,
    marginTop: 2,
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: 14,
    color: colores.textMuted,
    fontWeight: '600',
  },
  modalContent: {
    padding: 16,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colores.bordeSutil,
  },
  modalItemFecha: {
    fontSize: 10,
    color: colores.textSub,
    marginTop: 2,
  },

  // Estados de carga y error
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colores.mintLight,
    padding: 10,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: colores.mintBorder,
  },
  loadingTextSmall: {
    fontSize: 12,
    color: colores.forest,
  },
  errorCardContainer: {
    marginBottom: 14,
  },
  errorCard: {
    backgroundColor: colores.errorBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
  },
  errorIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  errorTitle: {
    fontSize: 15,
    color: colores.errorTexto,
    marginBottom: 4,
  },
  errorDescription: {
    fontSize: 12,
    color: '#7F1D1D',
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: colores.errorTexto,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 10,
    marginBottom: 8,
    width: '100%',
    alignItems: 'center',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
  },
  dismissButton: {
    paddingVertical: 4,
  },
  dismissButtonText: {
    color: colores.errorTexto,
    fontSize: 11,
    textDecorationLine: 'underline',
  },
});
