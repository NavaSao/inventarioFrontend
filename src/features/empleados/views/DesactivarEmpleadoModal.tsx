import React from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Empleado } from '../models/types';
import { UserOffIcon } from '../../../shared/components/Icons';

export interface DesactivarEmpleadoModalProps {
  readonly empleado: Empleado | null;
  readonly desactivando: boolean;
  readonly errorDesactivar: string | null;
  readonly onConfirmar: () => void;
  readonly onCancelar: () => void;
}

const colores = {
  forest: '#0F382A',
  muted: '#61746A',
  blanco: '#FFFFFF',
  borde: '#D9E3DC',
  peligro: '#B91C1C',
  peligroBg: '#FEE2E2',
  peligroBorde: '#FECACA',
  surface: '#F6F8F6',
};

export const DesactivarEmpleadoModal: React.FC<DesactivarEmpleadoModalProps> = ({
  empleado,
  desactivando,
  errorDesactivar,
  onConfirmar,
  onCancelar,
}) => {
  if (!empleado) return null;

  return (
    <Modal
      transparent
      animationType="fade"
      visible={Boolean(empleado)}
      onRequestClose={onCancelar}
      testID="modal-desactivar-empleado"
    >
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.iconCircle}>
            <UserOffIcon color={colores.peligro} size={24} />
          </View>

          <Text style={styles.title} accessibilityRole="header">
            Desactivar empleado
          </Text>

          <Text style={styles.body}>
            ¿Deseas desactivar a{' '}
            <Text style={styles.boldText}>{empleado.nombre}</Text> ({empleado.numeroEmpleado})?
            Perderá disponibilidad para nuevas asignaciones de software.
          </Text>

          {empleado.licenciasAsignadas > 0 && !errorDesactivar && (
            <View style={styles.hintBox}>
              <Text style={styles.hintText}>
                Este empleado registra actualmente {empleado.licenciasAsignadas}{' '}
                {empleado.licenciasAsignadas === 1 ? 'licencia asignada' : 'licencias asignadas'}.
                Si tiene licencias activas sin liberar, el servidor bloqueará la desactivación.
              </Text>
            </View>
          )}

          {errorDesactivar && (
            <View
              style={styles.errorBox}
              accessibilityRole="alert"
              testID="error-desactivar-empleado"
            >
              <Text style={styles.errorTitle}>No se pudo desactivar</Text>
              <Text style={styles.errorText}>{errorDesactivar}</Text>
            </View>
          )}

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onCancelar}
              disabled={desactivando}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Cancelar desactivación"
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.confirmBtn, desactivando && styles.confirmBtnDisabled]}
              onPress={onConfirmar}
              disabled={desactivando}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Confirmar desactivación"
              accessibilityState={{ busy: desactivando, disabled: desactivando }}
              testID="boton-confirmar-desactivar"
            >
              {desactivando ? (
                <ActivityIndicator color={colores.blanco} size="small" />
              ) : (
                <Text style={styles.confirmText}>Sí, desactivar</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 56, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colores.blanco,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colores.peligroBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: colores.forest,
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontSize: 14,
    color: colores.muted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 14,
  },
  boldText: {
    color: colores.forest,
    fontWeight: '700',
  },
  hintBox: {
    width: '100%',
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  hintText: {
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  errorBox: {
    width: '100%',
    backgroundColor: colores.peligroBg,
    borderColor: colores.peligroBorde,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.peligro,
    marginBottom: 4,
  },
  errorText: {
    fontSize: 13,
    color: colores.peligro,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.forest,
  },
  confirmBtn: {
    flex: 1.2,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: colores.peligro,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmBtnDisabled: {
    opacity: 0.7,
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.blanco,
  },
});
