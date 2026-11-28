import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { getApiBaseUrl } from './src/core/config';
import { FetchHttpClient } from './src/core/network/FetchHttpClient';
import { ExpoSecureStorage } from './src/core/storage/ExpoSecureStorage';
import { AuthService } from './src/features/auth/services/AuthService';
import { useAuthSessionViewModel } from './src/features/auth/viewmodels/useAuthSessionViewModel';
import { LoginScreen, loginBackgroundColor } from './src/features/auth/views/LoginScreen';
import { HomeScreen } from './src/features/home/views/HomeScreen';
import { DashboardService } from './src/features/dashboard/services/DashboardService';
import { LicenciasService } from './src/features/licencias/services/LicenciasService';
import { EmpleadosService } from './src/features/empleados/services/EmpleadosService';
import { ShieldIcon, WifiOffIcon } from './src/shared/components/Icons';

/**
 * Composition Root de la aplicación (SOLID - Dependency Inversion)
 * - Instancia las implementaciones de infraestructura (FetchHttpClient, ExpoSecureStorage).
 * - Inyecta las dependencias a los servicios (AuthService, DashboardService, LicenciasService, EmpleadosService).
 * - Conecta las vistas reactivamente.
 */
export default function App() {
  const baseUrl = useMemo(() => getApiBaseUrl(), []);
  const httpClient = useMemo(() => new FetchHttpClient(), []);
  const secureStorage = useMemo(() => new ExpoSecureStorage(), []);
  const authService = useMemo(
    () => new AuthService(httpClient, secureStorage, baseUrl),
    [baseUrl, httpClient, secureStorage]
  );
  const dashboardService = useMemo(
    () => new DashboardService(httpClient, secureStorage, baseUrl),
    [baseUrl, httpClient, secureStorage]
  );
  const licenciasService = useMemo(
    () => new LicenciasService(httpClient, secureStorage, baseUrl),
    [baseUrl, httpClient, secureStorage]
  );
  const empleadosService = useMemo(
    () => new EmpleadosService(httpClient, secureStorage, baseUrl),
    [baseUrl, httpClient, secureStorage]
  );

  const {
    sessionState,
    cerrandoSesion,
    errorLogout,
    avisoLogoutExitoso,
    reintentarValidacion,
    cerrarSesion,
    confirmarCierreLocal,
    descartarErrorLogout,
    notificarLoginExitoso,
  } = useAuthSessionViewModel(authService);
  const autenticado = sessionState.status === 'autenticado';
  const mostrandoLogin = sessionState.status === 'no_autenticado';

  const handleCerrarSesion = () => {
    void cerrarSesion();
  };

  const handleConfirmarCierreLocal = () => {
    void confirmarCierreLocal();
  };

  return (
    <View style={styles.rootContainer}>
      <View
        style={[
          styles.deviceFrame,
          mostrandoLogin && styles.loginRoot,
          autenticado && styles.appRoot,
        ]}
      >
        <StatusBar style="dark" />
        {Platform.OS === 'web' && (
          <View style={styles.notchContainer} pointerEvents="none">
            <View style={styles.notchPill} />
          </View>
        )}

        {sessionState.status === 'cargando' && (
          <View style={styles.centerContainer}>
            <View style={styles.welcomeCard}>
              <View style={styles.welcomeBadge}>
                <ShieldIcon color="#107C41" size={16} />
                <Text style={styles.welcomeBadgeText}>ASSETOPS · ACCESO SEGURO</Text>
              </View>
              <Text style={styles.welcomeTitle} accessibilityRole="header">
                Bienvenido a AssetOps
              </Text>
              <ActivityIndicator size="large" color="#107C41" style={styles.welcomeSpinner} />
              <Text style={styles.loadingText}>Verificando sesión de administrador...</Text>
            </View>
          </View>
        )}

        {sessionState.status === 'fallo_conexion' && (
          <View style={styles.centerContainer}>
            <View style={styles.errorCard} accessibilityRole="alert">
              <View style={styles.errorIconBox}>
                <WifiOffIcon color="#9C2E24" size={28} />
              </View>
              <Text style={styles.errorTitle} accessibilityRole="header">
                Fallo de conexión
              </Text>
              <Text style={styles.errorDescription}>
                No se pudo contactar al servidor en {baseUrl}. Verifica que el backend esté activo e intenta de nuevo.
              </Text>

              <TouchableOpacity
                style={styles.retryButton}
                onPress={reintentarValidacion}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.retryButtonText}>Reintentar conexión</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleConfirmarCierreLocal}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.cancelButtonText}>Ingresar con otra cuenta</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {sessionState.status === 'autenticado' && (
          <HomeScreen
            usuario={sessionState.usuario}
            onCerrarSesion={handleCerrarSesion}
            cerrandoSesion={cerrandoSesion}
            errorLogout={errorLogout}
            onReintentarLogout={handleCerrarSesion}
            onConfirmarCierreLocal={handleConfirmarCierreLocal}
            onDescartarErrorLogout={descartarErrorLogout}
            dashboardService={dashboardService}
            licenciasService={licenciasService}
            empleadosService={empleadosService}
          />
        )}

        {mostrandoLogin && (
          <LoginScreen
            authService={authService}
            onLoginExitoso={notificarLoginExitoso}
            avisoSesion={avisoLogoutExitoso}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#090D16',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#F6F8F6',
    overflow: 'hidden',
    position: 'relative',
    ...Platform.select({
      web: {
        height: '100%',
        maxHeight: 930,
        borderRadius: 40,
        boxShadow: '0 30px 80px -15px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 255, 255, 0.1)',
        marginVertical: 12,
      },
      default: {},
    }),
  },
  notchContainer: {
    position: 'absolute',
    top: 6,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  notchPill: {
    width: 90,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0F382A',
  },
  loginRoot: { backgroundColor: loginBackgroundColor },
  appRoot: { backgroundColor: '#F6F8F6' },
  centerContainer: {
    flex: 1,
    backgroundColor: '#F6F8F6',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  welcomeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 28,
    borderWidth: 1,
    borderColor: '#D9E3DC',
    width: '100%',
    alignItems: 'center',
  },
  welcomeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    marginBottom: 14,
  },
  welcomeBadgeText: {
    color: '#0F382A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  welcomeTitle: {
    color: '#0F382A',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  welcomeSpinner: {
    marginTop: 20,
  },
  loadingText: {
    marginTop: 14,
    color: '#61746A',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: '#D9E3DC',
    width: '100%',
    alignItems: 'center',
  },
  errorIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FDECE9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F382A',
    textAlign: 'center',
    marginBottom: 8,
  },
  errorDescription: {
    fontSize: 13,
    color: '#61746A',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 19,
  },
  retryButton: {
    backgroundColor: '#107C41',
    borderRadius: 14,
    paddingVertical: 13,
    width: '100%',
    alignItems: 'center',
    marginBottom: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  cancelButton: {
    paddingVertical: 10,
    width: '100%',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#0F382A',
    fontSize: 13,
    fontWeight: '600',
  },
});
