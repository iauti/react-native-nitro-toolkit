import {
  applePhysicalDevice,
  applePlatform,
  appleSimulator,
} from '@react-native-harness/platform-apple';
import {
  androidEmulator,
  androidPlatform,
  physicalAndroidDevice,
} from '@react-native-harness/platform-android';

export default {
  entryPoint: './harness.entry.ts',
  appRegistryComponentName: 'main',
  cache: { metro: false },
  runners: [
    applePlatform({
      name: 'ios',
      device: appleSimulator('iPhone 16 Pro', '18.5'),
      bundleId: 'com.margelo.nitrofiletoolkit.example',
    }),
    androidPlatform({
      name: 'android',
      device: androidEmulator('Pixel_8_API_36', {
        apiLevel: 36,
        profile: 'pixel_8',
        diskSize: '2G',
        heapSize: '1G',
      }),
      bundleId: 'com.margelo.nitrofiletoolkit.example',
    }),
    // Any already-running device by manufacturer and model, e.g. a second emulator
    // while another process owns Pixel_8_API_36: HARNESS_ANDROID_DEVICE="Google/sdk_gphone64_arm64".
    ...(process.env.HARNESS_ANDROID_DEVICE
      ? [
          androidPlatform({
            name: 'android-device',
            device: physicalAndroidDevice(
              ...process.env.HARNESS_ANDROID_DEVICE.split('/'),
            ),
            bundleId: 'com.margelo.nitrofiletoolkit.example',
          }),
        ]
      : []),
    // A connected iPhone by its name in Finder / `xcrun devicectl list devices`, e.g.
    // HARNESS_IOS_DEVICE="iPhone SE". The app must already be installed; Metro on 8081.
    ...(process.env.HARNESS_IOS_DEVICE
      ? [
          applePlatform({
            name: 'ios-device',
            device: applePhysicalDevice(process.env.HARNESS_IOS_DEVICE),
            bundleId:
              process.env.HARNESS_IOS_BUNDLE_ID ??
              'com.margelo.nitrofiletoolkit.example',
          }),
        ]
      : []),
  ],
  defaultRunner: 'ios',
  // Another Metro (e.g. an app's dev server) may already own 8081.
  ...(process.env.HARNESS_METRO_PORT
    ? { metroPort: Number(process.env.HARNESS_METRO_PORT) }
    : {}),
  // Benchmarks copy hundreds of MiB per test; opt in with HARNESS_TEST_TIMEOUT_MS.
  ...(process.env.HARNESS_TEST_TIMEOUT_MS
    ? { testTimeout: Number(process.env.HARNESS_TEST_TIMEOUT_MS) }
    : {}),
};
