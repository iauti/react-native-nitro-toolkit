// Shared by the real-world harness files: the corpus manifest that scripts/corpus/build.mjs
// writes, the expectation matcher, and the report that `pull-and-verify.mjs` reads back.
import { Platform } from 'react-native';
import { FileToolkit, type Atomicity, type FileLocation } from '@nitro-toolkit/files';

import { patternBlock, patternBlockCount } from './pattern';

export const files = FileToolkit.getFileSystem();
export const corpusFile = (path: string) => files.location('documents', `corpus/files/${path}`);
export const outAt = (path: string) => files.location('documents', `corpus-out/${path}`);

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** One expectation; `ios` and `android` replace it on that platform. */
export interface Expect {
  eq?: Json;
  absent?: true;
  observe?: true;
  tol?: number;
  relTol?: number;
  /** A wall-clock time read in the device's time zone, such as `2024-05-01T10:30:00`. */
  localWallClock?: string;
  oneOf?: Json[];
  note?: string;
}
export type FieldSpec = Expect & { ios?: Expect; android?: Expect };

/** `code: null` means "must succeed"; `'any'` accepts every code of the package. */
export interface ErrorSpec {
  code?: string | null;
  observe?: true;
  note?: string;
  escape?: string;
}
export type PlatformErrorSpec = ErrorSpec & { ios?: ErrorSpec; android?: ErrorSpec };

export interface CorpusFile {
  path: string;
  byteCount: string;
  sha256: string;
  category: string;
}
export interface MediaCase {
  id: string;
  path: string;
  fields: Record<string, FieldSpec>;
  error?: PlatformErrorSpec;
  variants?: ('uri' | 'path')[];
}
export interface TextCase {
  id: string;
  path: string;
  encoding: 'utf-8' | 'utf-16le' | 'utf-16be';
  expect?: Expect;
  error?: string;
}
export interface ExpectedFile {
  path: string;
  byteCount: string;
  sha256: string | null;
}
export interface ZipCase {
  id: string;
  path: string;
  maxByteCount: string;
  note?: string;
  error?: PlatformErrorSpec;
  entryCount?: number;
  byteCount?: string;
  fileCount?: number;
  files?: ExpectedFile[];
  sampled?: boolean;
  dirs?: string[];
  inner?: { files: ExpectedFile[] };
}
export interface CreatedEntry {
  name: string;
  size: number;
  crc32: number;
  sha256: string | null;
  isDirectory: boolean;
}
export interface CreateCase {
  id: string;
  source: string;
  entryCount: number;
  entries: CreatedEntry[];
}
export interface GeneratorCase {
  id: string;
  byteCount: string;
  sha256: string;
  large: boolean;
}
export interface SaverCase {
  id: string;
  path: string;
  collection: 'images' | 'videos' | 'audio' | 'downloads';
  album?: string;
  displayWidth?: number;
  displayHeight?: number;
  durationMs?: number;
  byteCount?: string;
  error?: PlatformErrorSpec;
}
export interface Manifest {
  version: number;
  createdAt: string;
  serverUrl: string;
  cookieDomainBase?: string;
  manualShare: boolean;
  large: boolean;
  files: CorpusFile[];
  emptyDirs: string[];
  names: string[];
  many: { dir: string; count: number; hidden: string };
  deep: { dir: string; leaf: string };
  media: MediaCase[];
  text: TextCase[];
  zips: ZipCase[];
  created: CreateCase[];
  generators: GeneratorCase[];
  saver: SaverCase[];
  share: string[];
}

export const SKIP_NOTE =
  'No corpus: Documents/corpus/manifest.json is missing. Build it with scripts/corpus/build.mjs and copy it ' +
  'with scripts/corpus/push.mjs (see scripts/corpus/README.md).';

let manifestPromise: Promise<Manifest | undefined> | undefined;

/** The pushed manifest, or `undefined` (with one warning) when the corpus is not on the device. */
export function loadManifest(): Promise<Manifest | undefined> {
  manifestPromise ??= (async () => {
    const source = files.location('documents', 'corpus/manifest.json');
    if (!(await files.stat(source))) {
      console.warn(`[real-world] ${SKIP_NOTE}`);
      return undefined;
    }
    return JSON.parse(await files.readText({ source, encoding: 'utf-8', maxByteCount: 64n << 20n })) as Manifest;
  })();
  return manifestPromise;
}

/** The manifest for a test, or a skip with the reason when it is missing. */
export async function requireManifest(context: { skip: (note?: string) => void }): Promise<Manifest> {
  const manifest = await loadManifest();
  if (!manifest) context.skip(SKIP_NOTE);
  return manifest as Manifest;
}

export function forPlatform<T extends object>(spec: T & { ios?: T; android?: T }): T {
  const override = Platform.OS === 'ios' ? spec.ios : Platform.OS === 'android' ? spec.android : undefined;
  return override ?? spec;
}

/** A JSON-safe copy for the report: bigints as strings, dates as ISO text, `undefined` spelled out. */
export function show(value: unknown): unknown {
  if (value === undefined) return '(undefined)';
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof ArrayBuffer) return `(ArrayBuffer ${value.byteLength})`;
  if (Array.isArray(value)) return value.map(show);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, show(inner)]));
  }
  return value;
}

export function getPath(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((at, key) => (at == null ? undefined : (at as Record<string, unknown>)[key]), value);
}

const localWallClockIso = (text: string) => {
  const [date, time] = text.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi, s] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi, s).toISOString();
};

const sameJson = (a: unknown, b: unknown) => JSON.stringify(show(a)) === JSON.stringify(show(b));

/** Compares `actual` with an expectation (already resolved for this platform). */
export function matches(spec: Expect, actual: unknown): { status: 'pass' | 'fail' | 'observe'; expected: unknown } {
  if (spec.observe) return { status: 'observe', expected: 'observe' };
  if (spec.absent) return { status: actual === undefined ? 'pass' : 'fail', expected: '(undefined)' };
  if (spec.localWallClock !== undefined) {
    const expected = localWallClockIso(spec.localWallClock);
    return { status: actual instanceof Date && actual.toISOString() === expected ? 'pass' : 'fail', expected };
  }
  if (spec.oneOf) return { status: spec.oneOf.some((option) => sameJson(option, actual)) ? 'pass' : 'fail', expected: { oneOf: spec.oneOf } };
  const expected = spec.eq;
  if (typeof expected === 'number' && typeof actual === 'number') {
    const allowed = Math.max(spec.tol ?? 0, Math.abs(expected) * (spec.relTol ?? 0));
    const ok = allowed > 0 ? Math.abs(actual - expected) <= allowed : actual === expected;
    return { status: ok ? 'pass' : 'fail', expected: allowed > 0 ? `${expected} ± ${+allowed.toFixed(6)}` : expected };
  }
  if (actual instanceof Date) return { status: actual.toISOString() === expected ? 'pass' : 'fail', expected };
  if (typeof actual === 'bigint') return { status: String(actual) === String(expected) ? 'pass' : 'fail', expected };
  return { status: sameJson(expected, actual) ? 'pass' : 'fail', expected };
}

export type Status = 'pass' | 'fail' | 'observe' | 'skipped';
export interface CheckRecord {
  suite: string;
  case: string;
  check: string;
  status: Status;
  expected?: unknown;
  actual?: unknown;
  ms?: number;
  note?: string;
}
export interface Timing {
  suite: string;
  name: string;
  ms: number;
  byteCount?: string;
  mibPerSecond?: number;
}

const REPORT = () => outAt('corpus-report.json');

/**
 * Collects the checks of one harness file. Each data-driven case is checked in full; `fail`
 * throws once at the end with every failing case and its differences.
 */
export class Report {
  readonly records: CheckRecord[] = [];
  readonly timings: Timing[] = [];

  constructor(readonly suite: string) {}

  add(caseId: string, check: string, status: Status, fields: Omit<CheckRecord, 'suite' | 'case' | 'check' | 'status'> = {}) {
    this.records.push({
      suite: this.suite,
      case: caseId,
      check,
      status,
      ...fields,
      ...('expected' in fields ? { expected: show(fields.expected) } : {}),
      ...('actual' in fields ? { actual: show(fields.actual) } : {}),
    });
    return status;
  }

  /** Checks one field against its spec for this platform and records the result. */
  field(caseId: string, name: string, spec: FieldSpec, actual: unknown) {
    const resolved = forPlatform(spec);
    const { status, expected } = matches(resolved, actual);
    return this.add(caseId, name, status, { expected, actual, note: resolved.note });
  }

  /** Expect `condition`; record the values either way. */
  check(caseId: string, name: string, condition: boolean, expected: unknown, actual: unknown, note?: string) {
    return this.add(caseId, name, condition ? 'pass' : 'fail', { expected, actual, note });
  }

  time(name: string, ms: number, byteCount?: bigint) {
    const mibPerSecond = byteCount !== undefined && ms > 0 ? +(Number(byteCount) / 1048576 / (ms / 1000)).toFixed(1) : undefined;
    this.timings.push({ suite: this.suite, name, ms: Math.round(ms), byteCount: byteCount?.toString(), mibPerSecond });
  }

  /** Throws one error that lists every failed case of `caseIds` (all cases when omitted). */
  throwIfFailed(caseIds?: string[]) {
    const wanted = caseIds && new Set(caseIds);
    const failed = new Map<string, CheckRecord[]>();
    for (const record of this.records) {
      if (record.status !== 'fail' || (wanted && !wanted.has(record.case))) continue;
      failed.set(record.case, [...(failed.get(record.case) ?? []), record]);
    }
    if (!failed.size) return;
    const lines = [...failed].map(([id, records]) =>
      `${id}:\n${records.map((r) => `    ${r.check}: expected ${JSON.stringify(r.expected)}, actual ${JSON.stringify(r.actual)}${r.note ? ` (${r.note})` : ''}`).join('\n')}`,
    );
    throw new Error(`${failed.size} case(s) failed in ${this.suite}:\n${lines.join('\n')}`);
  }

  /** Merges this suite into Documents/corpus-out/corpus-report.json; other suites stay. */
  async save() {
    const target = REPORT();
    let report: { device?: unknown; suites: Record<string, unknown> } = { suites: {} };
    if (await files.stat(target)) {
      report = JSON.parse(await files.readText({ source: target, encoding: 'utf-8', maxByteCount: 256n << 20n }));
    }
    report.device = deviceInfo();
    report.suites[this.suite] = { savedAt: new Date().toISOString(), records: this.records, timings: this.timings };
    await files.writeText({
      destination: target,
      text: JSON.stringify(report, null, 1),
      encoding: 'utf-8',
      mode: 'replace',
      atomicity: 'preferred',
      createParentDirectories: true,
    });
  }
}

export function deviceInfo() {
  const constants = Platform.constants as unknown as Record<string, unknown>;
  const keys = ['Brand', 'Manufacturer', 'Model', 'Release', 'Fingerprint', 'osVersion', 'systemName', 'interfaceIdiom'];
  return {
    os: Platform.OS,
    version: Platform.Version,
    constants: Object.fromEntries(keys.filter((key) => constants[key] !== undefined).map((key) => [key, constants[key]])),
    buildType: __DEV__ ? 'debug (__DEV__)' : 'release',
    hermes: typeof (globalThis as { HermesInternal?: unknown }).HermesInternal === 'object',
  };
}

/** Runs `operation` and returns its result or error together with the time it took. */
export async function timed<T>(operation: () => Promise<T>): Promise<{ value?: T; error?: unknown; ms: number }> {
  const start = performance.now();
  try {
    const value = await operation();
    return { value, ms: performance.now() - start };
  } catch (error) {
    return { error, ms: performance.now() - start };
  }
}

/** Code points, for names whose spelling (NFC or NFD) matters in a report. */
export const codePoints = (text: string) => [...text].map((char) => `U+${(char.codePointAt(0) ?? 0).toString(16)}`).join(' ');

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Checks an outcome against an error spec; returns false when the spec wanted an error. */
export function checkOutcome(report: Report, caseId: string, spec: PlatformErrorSpec | undefined, error: unknown, pattern: RegExp) {
  const resolved = spec ? forPlatform(spec) : { code: null };
  const actual = error === undefined ? 'resolved' : messageOf(error);
  const code = error === undefined ? null : (messageOf(error).match(pattern)?.[1] ?? '(no code)');
  if (resolved.observe) {
    report.add(caseId, 'outcome', 'observe', { expected: 'observe', actual, note: resolved.note });
    return error === undefined;
  }
  const wanted = resolved.code ?? null;
  const ok = wanted === 'any' ? code !== null && code !== '(no code)' : code === wanted;
  report.add(caseId, 'outcome', ok ? 'pass' : 'fail', {
    expected: wanted === null ? 'resolved' : `[${wanted}]`,
    actual,
    note: resolved.note,
  });
  return error === undefined;
}

/**
 * Lists `documents/<root>/<dir>` recursively, page by page. Paths are relative to it and keep
 * the platform's spelling (NFC or NFD). `dir` must be ASCII: it is found in each item's URI.
 */
export async function listTree(root: 'corpus/files' | 'corpus-out', dir: string) {
  const directory = files.location('documents', `${root}/${dir}`);
  const marker = `/${root}/${dir}/`;
  const entries: { path: string; kind: string; byteCount?: bigint; location: FileLocation }[] = [];
  let cursor: string | undefined;
  do {
    const page = await files.list({ directory, cursor, maxEntryCount: 500n, recursive: true });
    for (const item of page.items) {
      const path = decodeURIComponent(item.location.uri).replace(/\/$/, '');
      const at = path.indexOf(marker);
      entries.push({
        path: at === -1 ? `(outside ${marker}) ${path}` : path.slice(at + marker.length),
        kind: item.kind,
        byteCount: item.byteCount,
        location: item.location,
      });
    }
    cursor = page.nextCursor;
  } while (cursor);
  return entries;
}

/** Writes pattern `nitro-corpus-v1` of `byteCount` bytes through a staged writer, 1 MiB per call. */
export async function writePattern(destination: FileLocation, byteCount: bigint, atomicity: Atomicity = 'preferred') {
  const writer = await files.openWriter({ destination, mode: 'replace', atomicity, createParentDirectories: true });
  try {
    const blocks = patternBlockCount(byteCount);
    for (let k = 0n; k < blocks; k++) await writer.write(patternBlock(k, byteCount));
    return await writer.commit();
  } catch (error) {
    await writer.abort().catch(() => undefined);
    throw error;
  } finally {
    writer.close();
  }
}

/** Free space check before a large write; returns a skip note when there is not enough. */
export async function lackOfSpace(needed: bigint) {
  const { availableByteCount } = await files.getDiskSpace('documents');
  return availableByteCount < needed
    ? `needs ${needed / 1048576n} MiB free, the device has ${availableByteCount / 1048576n} MiB`
    : undefined;
}
