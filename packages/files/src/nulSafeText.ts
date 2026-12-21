/* eslint-disable no-bitwise -- UTF-8, UTF-16 and base64 are bit layouts */
import type { FileToolkitFactory } from './specs/FileToolkitFactory.nitro'
import type { FileSystem } from './specs/FileSystem.nitro'
import type { TextEncoding, WriteTextOptions } from './types/FileOptions'

// On Android, Nitro hands each string argument to Kotlin through fbjni's
// `make_jstring(std::string)`, which reads it as a C string: the text ends at
// the first U+0000. `writeText` text that contains U+0000 is therefore encoded
// here and sent as base64, which has no U+0000. Results (Kotlin to JS) keep
// U+0000, so `readText` needs no change.
// ponytail: remove when fbjni or Nitro pass the length of a std::string.

const BASE64 =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/**
 * Encode text as the native side does. A lone surrogate becomes U+FFFD, as it
 * does when JSI converts a string to UTF-8.
 */
export function encodeText(
  text: string,
  encoding: Exclude<TextEncoding, 'base64'>
): number[] {
  const bytes: number[] = []
  for (const char of text) {
    let code = char.codePointAt(0)!
    if (code >= 0xd800 && code <= 0xdfff) code = 0xfffd
    if (encoding === 'utf-8') {
      if (code < 0x80) bytes.push(code)
      else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
      else if (code < 0x10000) {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
      } else {
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        )
      }
      continue
    }
    const units =
      code < 0x10000
        ? [code]
        : [0xd800 + ((code - 0x10000) >> 10), 0xdc00 + ((code - 0x10000) & 0x3ff)]
    for (const unit of units) {
      if (encoding === 'utf-16le') bytes.push(unit & 0xff, unit >> 8)
      else bytes.push(unit >> 8, unit & 0xff)
    }
  }
  return bytes
}

export function toBase64(bytes: number[]): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!
    const b = bytes[i + 1]
    const c = bytes[i + 2]
    out += BASE64[a >> 2]
    out += BASE64[((a & 3) << 4) | ((b ?? 0) >> 4)]
    out += b === undefined ? '=' : BASE64[((b & 15) << 2) | ((c ?? 0) >> 6)]
    out += c === undefined ? '=' : BASE64[c & 63]
  }
  return out
}

/** The options to send to native code, with U+0000 moved out of `text`. */
export function nulSafeWriteTextOptions(
  options: WriteTextOptions
): WriteTextOptions {
  if (options.encoding === 'base64' || !options.text.includes('\0')) {
    return options
  }
  const text = toBase64(encodeText(options.text, options.encoding))
  return { ...options, text, encoding: 'base64' }
}

const targets = new WeakMap<object, object>()

/** `target`, with some methods replaced. Other members run on `target`. */
function withMethods<T extends object>(target: T, methods: Partial<T>): T {
  const proxy = new Proxy(target, {
    get(object, key) {
      if (key === 'equals') {
        return (other: object) =>
          (object as { equals(other: object): boolean }).equals(
            targets.get(other) ?? other
          )
      }
      if (Object.hasOwn(methods, key)) return methods[key as keyof T]
      const value: unknown = Reflect.get(object, key)
      return typeof value === 'function' ? value.bind(object) : value
    },
  })
  targets.set(proxy, target)
  return proxy
}

const fileSystems = new WeakMap<FileSystem, FileSystem>()

/** The factory, with `writeText` of its file system safe for U+0000. */
export function withNulSafeText(
  factory: FileToolkitFactory
): FileToolkitFactory {
  return withMethods(factory, {
    getFileSystem() {
      const files = factory.getFileSystem()
      let safe = fileSystems.get(files)
      if (!safe) {
        safe = withMethods(files, {
          writeText: (options: WriteTextOptions) =>
            files.writeText(nulSafeWriteTextOptions(options)),
        })
        fileSystems.set(files, safe)
      }
      return safe
    },
  })
}
