// JS side of the in-app native plugin "SessionGuide" (android/app/src/main/java/.../SessionGuidePlugin.java,
// ios/App/App/SessionGuidePlugin.swift). The native side only plays cues at the wall-clock times it is given and
// reports interruptions; all timing decisions stay in src/domain/breathEngine.js.
import { registerPlugin, Capacitor } from '@capacitor/core'

export const SessionGuide = registerPlugin('SessionGuide')
export const hasNativeGuide = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('SessionGuide')
