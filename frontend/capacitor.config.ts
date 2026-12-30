import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.smartagri360.app',
  appName: 'Smart Agri 360',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
    cleartext: true,
  },
  plugins: {
    CapacitorUpdater: {
      autoUpdate: 'off',
      httpsOnly: false,
      responseTimeout: 60,
    },
  },
};

export default config;
