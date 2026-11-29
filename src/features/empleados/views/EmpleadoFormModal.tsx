import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Empleado, ErroresCamposEmpleado } from '../models/types';
import { FormularioEmpleadoState } from '../viewmodels/useEmpleadosViewModel';
import { MailIcon } from '../../../shared/components/Icons';

import { PhoneModalFrame } from '../../../shared/components/PhoneModalFrame';
export interface EmpleadoFormModalProps {
  readonly visible: boolean;
  readonly empleadoEditando: Empleado | null;
  readonly formulario: FormularioEmpleadoState;
  readonly guardando: boolean;
  readonly errorFormulario: string | null;
  readonly erroresCampos: ErroresCamposEmpleado;
  readonly onCambiarCampo: <K extends keyof FormularioEmpleadoState>(
    campo: K,
    valor: FormularioEmpleadoState[K]
  ) => void;
  readonly onGuardar: () => void;
  readonly onCerrar: () => void;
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
  error: '#9C2E24',
  fondoError: '#FDECE9',
};

export const EmpleadoFormModal: React.FC<EmpleadoFormModalProps> = ({
  visible,
  empleadoEditando,
  formulario,
  guardando,
  errorFormulario,
  erroresCampos,
  onCambiarCampo,
  onGuardar,
  onCerrar,
}) => {
  if (!visible) return null;

  const esEdicion = Boolean(empleadoEditando);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCerrar}
      testID="modal-empleado-formulario"
    >
      <PhoneModalFrame>
<SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.header}>
            <View style={styles.headerTextCol}>
              <Text style={styles.title} accessibilityRole="header">
                {esEdicion ? 'Editar empleado' : 'Registrar empleado'}
              </Text>
              <Text style={styles.subtitle}>
                {esEdicion
                  ? 'Actualiza los datos del colaborador en tu organización'
                  : 'Da de alta un colaborador para asignar licencias de software'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onCerrar}
              disabled={guardando}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Cerrar formulario de empleado"
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {errorFormulario && (
              <View style={styles.errorBanner} accessibilityRole="alert" testID="error-formulario-empleado">
                <Text style={styles.errorBannerText}>{errorFormulario}</Text>
              </View>
            )}

            <Text style={styles.requiredLegend}>
              <Text style={styles.requiredAsterisk}>*</Text> Todos los campos son obligatorios
            </Text>

            <Text style={styles.label}>
              Nombre completo <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              accessibilityLabel="Nombre completo"
              style={[styles.input, erroresCampos.nombre && styles.inputError]}
              placeholder="Ej. Ana María López"
              placeholderTextColor={colores.sub}
              editable={!guardando}
              value={formulario.nombre}
              onChangeText={(texto) => onCambiarCampo('nombre', texto)}
            />
            {erroresCampos.nombre && (
              <Text style={styles.fieldError} testID="error-campo-nombre">
                {erroresCampos.nombre}
              </Text>
            )}

            <Text style={styles.label}>
              Correo electrónico <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              accessibilityLabel="Correo electrónico"
              style={[styles.input, erroresCampos.correo && styles.inputError]}
              placeholder="ana.lopez@empresa.com"
              placeholderTextColor={colores.sub}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              editable={!guardando}
              value={formulario.correo}
              onChangeText={(texto) => onCambiarCampo('correo', texto)}
            />
            {erroresCampos.correo && (
              <Text style={styles.fieldError} testID="error-campo-correo">
                {erroresCampos.correo}
              </Text>
            )}

            <Text style={styles.label}>
              Número de empleado <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              accessibilityLabel="Número de empleado"
              style={[styles.input, styles.inputMono, erroresCampos.numeroEmpleado && styles.inputError]}
              placeholder="Ej. EMP-010"
              placeholderTextColor={colores.sub}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!guardando}
              value={formulario.numeroEmpleado}
              onChangeText={(texto) => onCambiarCampo('numeroEmpleado', texto)}
            />
            <Text style={styles.helperText}>
              Se normalizará automáticamente en MAYÚSCULAS sin espacios (ej. EMP-010).
            </Text>
            {erroresCampos.numeroEmpleado && (
              <Text style={styles.fieldError} testID="error-campo-numeroEmpleado">
                {erroresCampos.numeroEmpleado}
              </Text>
            )}

            <View style={styles.twoCols}>
              <View style={styles.col}>
                <Text style={styles.label}>
                  Departamento <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <TextInput
                  accessibilityLabel="Departamento"
                  style={[styles.input, erroresCampos.departamento && styles.inputError]}
                  placeholder="Ej. Ingeniería"
                  placeholderTextColor={colores.sub}
                  editable={!guardando}
                  value={formulario.departamento}
                  onChangeText={(texto) => onCambiarCampo('departamento', texto)}
                />
                {erroresCampos.departamento && (
                  <Text style={styles.fieldError} testID="error-campo-departamento">
                    {erroresCampos.departamento}
                  </Text>
                )}
              </View>

              <View style={styles.col}>
                <Text style={styles.label}>
                  Cargo <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <TextInput
                  accessibilityLabel="Cargo"
                  style={[styles.input, erroresCampos.cargo && styles.inputError]}
                  placeholder="Ej. Desarrolladora"
                  placeholderTextColor={colores.sub}
                  editable={!guardando}
                  value={formulario.cargo}
                  onChangeText={(texto) => onCambiarCampo('cargo', texto)}
                />
                {erroresCampos.cargo && (
                  <Text style={styles.fieldError} testID="error-campo-cargo">
                    {erroresCampos.cargo}
                  </Text>
                )}
              </View>
            </View>

            {!esEdicion && (
              <TouchableOpacity
                style={[
                  styles.welcomeCard,
                  formulario.enviarCorreoBienvenida && styles.welcomeCardActive,
                ]}
                onPress={() =>
                  onCambiarCampo('enviarCorreoBienvenida', !formulario.enviarCorreoBienvenida)
                }
                disabled={guardando}
                activeOpacity={0.85}
                accessibilityRole="switch"
                accessibilityLabel="Enviar correo de bienvenida"
                aria-checked={formulario.enviarCorreoBienvenida}
                accessibilityState={{
                  checked: formulario.enviarCorreoBienvenida,
                  disabled: guardando,
                }}
                testID="switch-correo-bienvenida"
              >
                <View style={styles.welcomeIconBox}>
                  <MailIcon
                    color={formulario.enviarCorreoBienvenida ? colores.emerald : colores.muted}
                    size={18}
                  />
                </View>
                <View style={styles.welcomeTextCol}>
                  <Text style={styles.welcomeTitle}>Enviar correo de bienvenida</Text>
                  <Text style={styles.welcomeSub}>
                    El servidor enviará automáticamente un correo SMTP al registrar al empleado.
                  </Text>
                </View>
                <View
                  style={[
                    styles.toggleTrack,
                    formulario.enviarCorreoBienvenida && styles.toggleTrackActive,
                  ]}
                >
                  <View
                    style={[
                      styles.toggleThumb,
                      formulario.enviarCorreoBienvenida && styles.toggleThumbActive,
                    ]}
                  />
                </View>
              </TouchableOpacity>
            )}

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onCerrar}
                disabled={guardando}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.submitBtn, guardando && styles.submitBtnDisabled]}
                onPress={onGuardar}
                disabled={guardando}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ busy: guardando, disabled: guardando }}
                accessibilityLabel={esEdicion ? 'Guardar cambios' : 'Registrar empleado'}
                testID="boton-guardar-empleado"
              >
                {guardando ? (
                  <ActivityIndicator color={colores.blanco} size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {esEdicion ? 'Guardar cambios' : 'Registrar empleado'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
</PhoneModalFrame>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colores.surface,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: colores.blanco,
    borderBottomWidth: 1,
    borderBottomColor: colores.bordeCard,
  },
  headerTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colores.forest,
  },
  subtitle: {
    fontSize: 13,
    color: colores.muted,
    marginTop: 4,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colores.borde,
  },
  closeText: {
    fontSize: 16,
    color: colores.forest,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  errorBanner: {
    backgroundColor: colores.fondoError,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#F5C2BC',
  },
  errorBannerText: {
    color: colores.error,
    fontSize: 13,
    lineHeight: 19,
  },
  requiredLegend: {
    fontSize: 12,
    color: colores.muted,
    marginBottom: 12,
  },
  requiredAsterisk: {
    color: colores.error,
    fontWeight: '700',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.forest,
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    minHeight: 48,
    backgroundColor: colores.blanco,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: colores.forest,
  },
  inputMono: {
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  inputError: {
    borderColor: colores.error,
    backgroundColor: '#FFF7F6',
  },
  helperText: {
    fontSize: 11,
    color: colores.sub,
    marginTop: 4,
  },
  fieldError: {
    color: colores.error,
    fontSize: 12,
    marginTop: 4,
  },
  twoCols: {
    flexDirection: 'row',
    gap: 12,
  },
  col: {
    flex: 1,
  },
  welcomeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colores.blanco,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: 14,
    marginTop: 18,
    gap: 12,
  },
  welcomeCardActive: {
    backgroundColor: colores.mintLight,
    borderColor: '#A7F3D0',
  },
  welcomeIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colores.blanco,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colores.bordeCard,
  },
  welcomeTextCol: {
    flex: 1,
  },
  welcomeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.forest,
  },
  welcomeSub: {
    fontSize: 12,
    color: colores.muted,
    marginTop: 2,
    lineHeight: 16,
  },
  toggleTrack: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#CBD5E1',
    padding: 3,
    justifyContent: 'center',
  },
  toggleTrackActive: {
    backgroundColor: colores.emerald,
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colores.blanco,
    alignSelf: 'flex-start',
  },
  toggleThumbActive: {
    alignSelf: 'flex-end',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.blanco,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.forest,
  },
  submitBtn: {
    flex: 1.5,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: colores.emerald,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.blanco,
  },
});
