import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

/**
 * En web, los Modal de pantalla completa ocupan todo el navegador y escapan del
 * marco de teléfono definido en App.tsx. Este contenedor los encierra en el mismo
 * marco (ancho y alto máximos). En iOS/Android no altera nada.
 */
export const PhoneModalFrame: React.FC<{ readonly children: React.ReactNode }> = ({ children }) => {
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={styles.backdrop}>
      <View style={styles.frame}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#090D16',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    maxHeight: 930,
    marginVertical: 12,
    borderRadius: 40,
    overflow: 'hidden',
  },
});
