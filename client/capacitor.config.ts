import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cl.dpsistemas.academias',
  appName: 'DP Academias',
  webDir: 'dist',
  server: {
    url: 'https://academias.dpsistemas.cl/acceso?app=1',
    cleartext: false,
    allowNavigation: [
      'academias.dpsistemas.cl',
      '*.dpsistemas.cl',
      'ranasjiujitsu.cl',
      '*.ranasjiujitsu.cl',
      'northsidefightclub.cl',
      '*.northsidefightclub.cl',
      '*.netlify.app',
      'dp-academias.onrender.com',
      '*.mercadopago.cl',
      '*.mercadopago.com',
    ],
  },
};

export default config;
