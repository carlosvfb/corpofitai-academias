// Is this page running inside the native app? True in the phone build, and in a gym app
// (scripts/gym-apk): the native shell loading the web build from the server, where Capacitor's
// bridge and plugins are there although the build is the web one. A browser has no bridge.
// A function, so it reads the phone flag live (tests switch it) and the bridge once it exists.
import { MOBILE } from './mobile.js'

export const nativeShell = () => MOBILE || (typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.())
