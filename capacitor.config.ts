import type { CapacitorConfig } from '@capacitor/cli'
const config: CapacitorConfig = { appId: 'com.moduseries.frenzel', appName: '모두의 프다-프렌젤연습', webDir: 'dist', backgroundColor: '#071B27', server: { androidScheme: 'https' }, plugins: { CapacitorUpdater: { autoUpdate: false }, LocalNotifications: { smallIcon: 'ic_stat_guide', iconColor: '#2FA89C' } } }
export default config
