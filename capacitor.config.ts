import type { CapacitorConfig } from '@capacitor/cli'
// statsUrl and channelUrl are empty so the updater plugin never reports launches or device IDs to plugin.capgo.app.
const config: CapacitorConfig = { appId: 'com.moduseries.frenzel', appName: '모두의 프다-프렌젤연습', webDir: 'dist', backgroundColor: '#071B27', server: { androidScheme: 'https' }, plugins: { CapacitorUpdater: { autoUpdate: false, statsUrl: '', channelUrl: '' }, LocalNotifications: { smallIcon: 'ic_stat_guide', iconColor: '#2FA89C' } } }
export default config
