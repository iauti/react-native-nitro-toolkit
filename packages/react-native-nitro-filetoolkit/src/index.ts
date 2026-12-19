export { getFileToolkitErrorCode, type FileToolkitErrorCode } from './errors'
export { fetchBase64 } from './fetchBase64'
export { FileToolkit } from './FileToolkit'

export type { Base64Content, FetchBase64Options } from './fetchBase64'
export type { FileReader } from './specs/FileReader.nitro'
export type { FileSystem } from './specs/FileSystem.nitro'
export type { FileToolkitFactory } from './specs/FileToolkitFactory.nitro'
export type { FileWriter } from './specs/FileWriter.nitro'
export type {
  FileInfo,
  FileKind,
} from './types/FileInfo'
export type {
  FileLocation,
  FileLocationOrigin,
  FileSource,
  FileSourceScheme,
  ManagedDirectory,
} from './types/FileLocation'
export type {
  Atomicity,
  ClearManagedDirectoryOptions,
  ClearResult,
  CollisionPolicy,
  CopyOptions,
  CreateDirectoryOptions,
  DiskSpace,
  FilePage,
  HashAlgorithm,
  HashOptions,
  ImportFileOptions,
  ListOptions,
  MissingPolicy,
  MoveOptions,
  OpenWriterOptions,
  ReadChunk,
  ReadTextOptions,
  RemoveOptions,
  SourceInfo,
  TextEncoding,
  WriteMode,
  WriteTextOptions,
} from './types/FileOptions'
