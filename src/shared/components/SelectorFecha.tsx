import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarIcon } from './Icons';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const verde = '#107C41';
const bosque = '#0F382A';
const gris = '#82938B';

/** Convierte una fecha local a 'AAAA-MM-DD'. */
export function aIsoFecha(fecha: Date): string {
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${m}-${d}`;
}

/** Interpreta 'AAAA-MM-DD' como fecha local; devuelve null si no es válida. */
export function desdeIsoFecha(valor: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
  if (!match) return null;
  const fecha = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return fecha.getMonth() === Number(match[2]) - 1 ? fecha : null;
}

/** Suma meses conservando el día cuando es posible (útil para atajos). */
export function sumarMeses(fecha: Date, meses: number): Date {
  const destino = new Date(fecha.getFullYear(), fecha.getMonth() + meses, 1);
  const ultimoDia = new Date(destino.getFullYear(), destino.getMonth() + 1, 0).getDate();
  destino.setDate(Math.min(fecha.getDate(), ultimoDia));
  return destino;
}

export interface AtajoFecha {
  readonly etiqueta: string;
  readonly fecha: Date;
}

export interface SelectorFechaProps {
  /** Valor actual en formato 'AAAA-MM-DD' (puede estar vacío). */
  readonly valor: string;
  readonly onSeleccionar: (valorIso: string) => void;
  readonly habilitado?: boolean;
  readonly titulo: string;
  /** Atajos rápidos (p. ej. "Hoy", "+1 año"). */
  readonly atajos?: readonly AtajoFecha[];
}

/**
 * Botón de calendario que abre un selector de fecha mensual.
 * Implementado en React Native puro para funcionar igual en web, iOS y Android.
 */
export const SelectorFecha: React.FC<SelectorFechaProps> = ({
  valor,
  onSeleccionar,
  habilitado = true,
  titulo,
  atajos = [],
}) => {
  const [visible, setVisible] = useState(false);
  const [mesVisible, setMesVisible] = useState(() => new Date());
  const seleccionada = desdeIsoFecha(valor);
  const hoyIso = aIsoFecha(new Date());

  const abrir = () => {
    const base = seleccionada ?? atajos[0]?.fecha ?? new Date();
    setMesVisible(new Date(base.getFullYear(), base.getMonth(), 1));
    setVisible(true);
  };

  const elegir = (fecha: Date) => {
    onSeleccionar(aIsoFecha(fecha));
    setVisible(false);
  };

  const anio = mesVisible.getFullYear();
  const mes = mesVisible.getMonth();
  const desplazamiento = (new Date(anio, mes, 1).getDay() + 6) % 7; // semana inicia en lunes
  const diasMes = new Date(anio, mes + 1, 0).getDate();
  const celdas: (number | null)[] = [
    ...Array.from({ length: desplazamiento }, () => null),
    ...Array.from({ length: diasMes }, (_, i) => i + 1),
  ];

  const navegar = (meses: number) => setMesVisible(sumarMeses(mesVisible, meses));

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir calendario: ${titulo}`}
        disabled={!habilitado}
        onPress={abrir}
        hitSlop={8}
        style={[styles.disparador, !habilitado && styles.deshabilitado]}
      >
        <CalendarIcon color={verde} />
      </Pressable>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <Pressable style={styles.fondo} onPress={() => setVisible(false)}>
          <Pressable style={styles.tarjeta} onPress={() => undefined}>
            <Text style={styles.titulo}>{titulo}</Text>

            <View style={styles.navegacion}>
              <BotonNav etiqueta="«" accesible="Año anterior" onPress={() => navegar(-12)} />
              <BotonNav etiqueta="‹" accesible="Mes anterior" onPress={() => navegar(-1)} />
              <Text style={styles.mesTexto}>
                {MESES[mes]} {anio}
              </Text>
              <BotonNav etiqueta="›" accesible="Mes siguiente" onPress={() => navegar(1)} />
              <BotonNav etiqueta="»" accesible="Año siguiente" onPress={() => navegar(12)} />
            </View>

            <View style={styles.grid}>
              {DIAS_SEMANA.map((dia, i) => (
                <Text key={`h${i}`} style={[styles.celda, styles.encabezado]}>
                  {dia}
                </Text>
              ))}
              {celdas.map((dia, i) => {
                if (dia === null) return <View key={`v${i}`} style={styles.celda} />;
                const fecha = new Date(anio, mes, dia);
                const iso = aIsoFecha(fecha);
                const activa = iso === valor;
                return (
                  <Pressable
                    key={iso}
                    accessibilityRole="button"
                    accessibilityLabel={iso}
                    onPress={() => elegir(fecha)}
                    style={[styles.celda, activa && styles.celdaActiva, !activa && iso === hoyIso && styles.celdaHoy]}
                  >
                    <Text style={[styles.diaTexto, activa && styles.diaTextoActivo]}>{dia}</Text>
                  </Pressable>
                );
              })}
            </View>

            {atajos.length > 0 && (
              <View style={styles.atajos}>
                {atajos.map((atajo) => (
                  <Pressable
                    key={atajo.etiqueta}
                    accessibilityRole="button"
                    onPress={() => elegir(atajo.fecha)}
                    style={styles.atajo}
                  >
                    <Text style={styles.atajoTexto}>{atajo.etiqueta}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const BotonNav: React.FC<{ etiqueta: string; accesible: string; onPress: () => void }> = ({
  etiqueta,
  accesible,
  onPress,
}) => (
  <Pressable accessibilityRole="button" accessibilityLabel={accesible} onPress={onPress} style={styles.botonNav}>
    <Text style={styles.botonNavTexto}>{etiqueta}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  disparador: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  deshabilitado: { opacity: 0.4 },
  fondo: {
    flex: 1,
    backgroundColor: 'rgba(15, 56, 42, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  tarjeta: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
  },
  titulo: { fontSize: 15, fontWeight: '700', color: bosque, marginBottom: 12 },
  navegacion: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  mesTexto: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '600', color: bosque },
  botonNav: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ECFDF5' },
  botonNavTexto: { fontSize: 18, color: verde, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  celda: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  encabezado: { fontSize: 12, color: gris, fontWeight: '600', textAlignVertical: 'center', textAlign: 'center' },
  celdaActiva: { backgroundColor: verde },
  celdaHoy: { borderWidth: 1, borderColor: verde },
  diaTexto: { fontSize: 14, color: bosque },
  diaTextoActivo: { color: '#FFFFFF', fontWeight: '700' },
  atajos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  atajo: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: '#D1FAE5' },
  atajoTexto: { fontSize: 13, color: verde, fontWeight: '600' },
});
