import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const repositoryRoot = resolve(import.meta.dirname, '..')
const packages = [
  {
    directory: 'packages/files',
    required: [
      'NitroFileToolkit.podspec',
      'ios/HybridFileSystem.swift',
      'nitrogen/generated/android/NitroFileToolkitOnLoad.cpp',
      'nitrogen/generated/ios/NitroFileToolkitAutolinking.mm',
    ],
  },
  {
    directory: 'packages/media-meta',
    required: [
      'NitroMediaMeta.podspec',
      'cpp/IsoBmffReader.cpp',
      'cpp/MetadataText.hpp',
      'ios/HybridMediaInspector.swift',
      'ios/PrivacyInfo.xcprivacy',
      'nitrogen/generated/android/NitroMediaMetaOnLoad.cpp',
      'nitrogen/generated/ios/NitroMediaMetaAutolinking.mm',
    ],
  },
  {
    directory: 'packages/compress',
    required: [
      'NitroZip.podspec',
      'cpp/HybridZipArchiver.hpp',
      'cpp/ZipReader.cpp',
      'cpp/ZipWriter.cpp',
      'nitrogen/generated/android/NitroZipOnLoad.cpp',
      'nitrogen/generated/ios/NitroZipAutolinking.mm',
    ],
  },
  {
    directory: 'packages/share',
    required: [
      'NitroShare.podspec',
      'ios/HybridFileSharer.swift',
      'android/src/main/res/xml/nitro_share_paths.xml',
      'nitrogen/generated/android/NitroShareOnLoad.cpp',
      'nitrogen/generated/ios/NitroShareAutolinking.mm',
    ],
  },
  {
    directory: 'packages/media-saver',
    required: [
      'NitroMediaSaver.podspec',
      'ios/HybridMediaLibraryWriter.swift',
      'nitrogen/generated/android/NitroMediaSaverOnLoad.cpp',
      'nitrogen/generated/ios/NitroMediaSaverAutolinking.mm',
    ],
  },
  {
    directory: 'packages/cookies',
    required: [
      'NitroCookieStore.podspec',
      'ios/HybridCookieStore.swift',
      'nitrogen/generated/android/NitroCookieStoreOnLoad.cpp',
      'nitrogen/generated/ios/NitroCookieStoreAutolinking.mm',
    ],
  },
  {
    directory: 'packages/video',
    required: [
      'NitroVideo.podspec',
      'ios/HybridVideoCompressor.swift',
      'android/src/main/java/com/margelo/nitro/video/HybridVideoCompressor.kt',
      'nitrogen/generated/android/NitroVideoOnLoad.cpp',
      'nitrogen/generated/ios/NitroVideoAutolinking.mm',
    ],
  },
]
const requiredInEveryPackage = [
  'LICENSE',
  'README.md',
  'android/CMakeLists.txt',
  'android/build.gradle',
  'lib/index.d.ts',
  'lib/index.js',
  'nitro.json',
  'package.json',
  'react-native.config.js',
  'src/index.ts',
]
const forbidden = [
  /^docs\/(research|superpowers)\//,
  /^tests\//,
  /(^|\/)tsconfig(?:\.[^/]+)?\.json$/,
  /(^|\/)\.gradle\//,
  /(^|\/)node_modules\//,
]
const cache = mkdtempSync(join(tmpdir(), 'nitro-filetoolkit-npm-'))

function validate({ directory, required }) {
  const result = spawnSync(
    'npm',
    ['pack', '--dry-run', '--json', '--ignore-scripts'],
    {
      cwd: join(repositoryRoot, directory),
      encoding: 'utf8',
      env: { ...process.env, npm_config_cache: cache },
    }
  )

  assert.equal(result.status, 0, result.stderr || result.stdout)
  const [manifest] = JSON.parse(result.stdout)
  assert.ok(manifest, 'npm did not return a package manifest')

  const paths = new Set(manifest.files.map(({ path }) => path))
  for (const path of [...requiredInEveryPackage, ...required]) {
    assert.ok(paths.has(path), `${directory}: required file is missing: ${path}`)
  }
  for (const path of paths) {
    assert.equal(
      forbidden.some((pattern) => pattern.test(path)),
      false,
      `${directory}: development-only file leaked into the package: ${path}`
    )
  }

  console.log(
    `Validated ${directory}: ${manifest.entryCount} files (${manifest.unpackedSize} bytes unpacked).`
  )
}

try {
  packages.forEach(validate)
} finally {
  rmSync(cache, { recursive: true, force: true })
}
