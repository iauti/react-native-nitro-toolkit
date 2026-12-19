import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, beforeEach, test } from 'node:test'
import { crc32, deflateRawSync } from 'node:zlib'

const root = mkdtempSync(join(tmpdir(), 'nitro-zip-'))
const tool = join(root, 'ziptool')
const cpp = ['FileUri', 'Staging', 'ZipReader', 'ZipWriter'].map((name) => `cpp/${name}.cpp`)
const build = spawnSync(
  'clang++',
  ['-std=c++20', '-Wall', '-Wextra', '-Werror', '-g', '-O1', '-D_FILE_OFFSET_BITS=64', '-fsanitize=address,undefined', '-fno-sanitize-recover=all', '-Icpp', ...cpp, 'tests/cpp/ziptool.cpp', '-lz', '-o', tool],
  { cwd: join(import.meta.dirname, '..'), encoding: 'utf8' }
)
assert.equal(build.status, 0, build.stderr)
after(() => rmSync(root, { recursive: true, force: true }))

let dir
beforeEach(() => {
  dir = mkdtempSync(join(root, 'case-'))
})
const at = (...path) => join(dir, ...path)
const run = (...args) => spawnSync(tool, args.map(String), { encoding: 'utf8', maxBuffer: 2 ** 26 })
const ok = (result) => {
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}
const rejects = (result, code) => {
  assert.equal(result.status, 1, `expected [zip/${code}], got: ${result.stdout}${result.stderr}`)
  assert.match(result.stderr, new RegExp(`^\\[zip/${code}\\]`))
}
const leftovers = () => readdirSync(dir).filter((name) => name.startsWith('.nitro-zip-'))
const limit = 1 << 20

/** Builds an archive from entries whose fields can contradict each other. */
function makeZip(entries) {
  const locals = []
  const centrals = []
  let offset = 0
  for (const { name, data = '', method = 8, flags = 0x800, madeBy = 20, attributes = 0, size, crc } of entries) {
    const content = Buffer.from(data)
    const body = method === 8 ? deflateRawSync(content) : content
    const nameBytes = Buffer.isBuffer(name) ? name : Buffer.from(name)
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0)
    common.writeUInt16LE(flags, 2)
    common.writeUInt16LE(method, 4)
    common.writeUInt32LE(crc ?? crc32(content), 10)
    common.writeUInt32LE(body.length, 14)
    common.writeUInt32LE(size ?? content.length, 18)
    common.writeUInt16LE(nameBytes.length, 22)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(attributes, 6)
    tail.writeUInt32LE(offset, 10)
    const local = Buffer.concat([Buffer.from('PK\x03\x04'), common, nameBytes, body])
    centrals.push(Buffer.from('PK\x01\x02'), Buffer.from([madeBy & 255, madeBy >> 8]), common, tail, nameBytes)
    locals.push(local)
    offset += local.length
  }
  const central = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06')
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(central.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, central, end])
}

function extractMade(entries, max = limit) {
  writeFileSync(at('a.zip'), makeZip(entries))
  return run('extract', at('a.zip'), at('out'), 'fail', max)
}

test('a directory survives a round trip, and other tools read the archive', () => {
  mkdirSync(at('in/sub/empty'), { recursive: true })
  writeFileSync(at('in/one.txt'), 'one')
  writeFileSync(at('in/.hidden'), 'hidden')
  writeFileSync(at('in/nothing'), '')
  writeFileSync(at('in/sub/été 100%.bin'), Buffer.alloc(700_000, 'abc'))
  symlinkSync('/etc/hosts', at('in/link'))
  assert.match(ok(run('create', at('in'), at('a.zip'), 'fail')), /^6 /)

  const check = spawnSync('unzip', ['-t', at('a.zip')], { encoding: 'utf8' })
  assert.equal(check.status, 0, check.stdout + check.stderr)

  const files = ok(run('extract', `file://${at('a.zip')}`, at('out'), 'fail', limit)).trim().split('\n')
  assert.equal(files.length, 4)
  assert.ok(files.some((uri) => uri.endsWith('%20100%25.bin')), files.join())
  for (const name of ['one.txt', '.hidden', 'nothing', 'sub/été 100%.bin']) {
    assert.deepEqual(readFileSync(at('out', name)), readFileSync(at('in', name)))
  }
  assert.ok(existsSync(at('out/sub/empty')))
  assert.ok(!existsSync(at('out/link')))
  assert.deepEqual(leftovers(), [])
})

test('extracts an archive of the system zip tool', () => {
  mkdirSync(at('in/sub'), { recursive: true })
  writeFileSync(at('in/sub/a.txt'), 'a'.repeat(5000))
  assert.equal(spawnSync('zip', ['-qr', at('a.zip'), '.'], { cwd: at('in') }).status, 0)
  ok(run('extract', at('a.zip'), at('out'), 'fail', limit))
  assert.equal(readFileSync(at('out/sub/a.txt'), 'utf8'), 'a'.repeat(5000))
})

test('one file becomes one entry, and an archive inside the source does not contain itself', () => {
  writeFileSync(at('one.txt'), 'one')
  assert.match(ok(run('create', at('one.txt'), at('one.zip'), 'fail')), /^1 /)
  mkdirSync(at('in'))
  writeFileSync(at('in/a'), 'a')
  assert.match(ok(run('create', at('in'), at('in/b.zip'), 'fail')), /^1 /)
  assert.match(ok(run('create', at('in'), at('in/b.zip'), 'replace')), /^1 /)
})

test('collision "fail" keeps existing files, and "replace" merges', () => {
  writeFileSync(at('a.zip'), makeZip([{ name: 'a', data: 'new' }, { name: 'b', data: 'b' }]))
  mkdirSync(at('out'))
  writeFileSync(at('out/a'), 'old')
  writeFileSync(at('out/keep'), 'keep')
  rejects(run('extract', at('a.zip'), at('out'), 'fail', limit), 'already-exists')
  assert.deepEqual(readdirSync(at('out')).sort(), ['a', 'keep'])
  assert.equal(readFileSync(at('out/a'), 'utf8'), 'old')
  ok(run('extract', at('a.zip'), at('out'), 'replace', limit))
  assert.equal(readFileSync(at('out/a'), 'utf8'), 'new')
  assert.equal(readFileSync(at('out/keep'), 'utf8'), 'keep')
  rejects(run('create', at('out'), at('a.zip'), 'fail'), 'already-exists')
})

for (const name of ['../evil', 'a/../../evil', '/tmp/evil', '..\\evil', 'a/..', 'a\0b']) {
  test(`rejects the entry name ${JSON.stringify(name)}`, () => {
    rejects(extractMade([{ name: 'good', data: 'x' }, { name, data: 'x' }]), 'invalid-archive')
    assert.ok(!existsSync(at('out')) && !existsSync(at('evil')))
    assert.deepEqual(leftovers(), [])
  })
}

test('limits the extracted size', () => {
  const bomb = [{ name: 'bomb', data: Buffer.alloc(limit + 1) }]
  rejects(extractMade(bomb), 'limit-exceeded')
  ok(extractMade(bomb, limit + 1))
})

test('rejects an entry that is larger than its header says', () => {
  rejects(extractMade([{ name: 'bomb', data: Buffer.alloc(500_000), size: 10 }]), 'invalid-archive')
  assert.ok(!existsSync(at('out')))
})

test('rejects damaged, duplicate, encrypted, linked and unknown entries', () => {
  rejects(extractMade([{ name: 'a', data: 'x', crc: 1 }]), 'invalid-archive')
  rejects(extractMade([{ name: 'a', data: 'x' }, { name: './a', data: 'y' }]), 'invalid-archive')
  rejects(extractMade([{ name: 'a', data: 'x', flags: 0x801 }]), 'unsupported')
  rejects(extractMade([{ name: 'a', data: '/etc/hosts', madeBy: 3 << 8, attributes: (0o120777 << 16) >>> 0 }]), 'unsupported')
  rejects(extractMade([{ name: 'a', data: 'x', method: 12 }]), 'unsupported')
  rejects(run('extract', at('missing.zip'), at('out'), 'fail', limit), 'not-found')
  writeFileSync(at('text.zip'), 'this is not an archive')
  rejects(run('extract', at('text.zip'), at('out'), 'fail', limit), 'invalid-archive')
  writeFileSync(at('empty.zip'), '')
  rejects(run('extract', at('empty.zip'), at('out'), 'fail', limit), 'invalid-archive')
  rejects(run('extract', 'relative.zip', at('out'), 'fail', limit), 'invalid-uri')
  rejects(run('create', 'file:///a%zz', at('b.zip'), 'fail'), 'invalid-uri')
  rejects(run('create', at('missing'), at('b.zip'), 'fail'), 'not-found')
})

test('reads stored entries, backslashes, code page 437 and an empty archive', () => {
  ok(extractMade([
    { name: 'dir\\stored', data: 'stored', method: 0 },
    { name: Buffer.from([0x81, 0x62, 0xe1]), data: 'x', flags: 0 },
  ]))
  assert.equal(readFileSync(at('out/dir/stored'), 'utf8'), 'stored')
  assert.ok(existsSync(at('out/übß')))
  writeFileSync(at('none.zip'), makeZip([]))
  ok(run('extract', at('none.zip'), at('none'), 'fail', 0))
  assert.deepEqual(readdirSync(at('none')), [])
})

test('random damage never crashes the reader', () => {
  writeFileSync(at('a.zip'), makeZip([
    { name: 'a/b.txt', data: 'hello '.repeat(40) },
    { name: 'stored', data: 'stored', method: 0 },
    { name: 'dir/', method: 0 },
  ]))
  mkdirSync(at('fuzz'))
  assert.ok(Number(ok(run('fuzz', at('a.zip'), at('fuzz'), 3000))) > 500)
  assert.deepEqual(readdirSync(at('fuzz')), ['input.zip'])
})

// The two ZIP64 tests are slow: run them with ZIP64_TEST=1 after a change to the reader or writer.
// This one needs 4.3 GB of logical size, but the file is sparse and compresses to about 4 MB.
test('a file above 4 GiB uses ZIP64', { skip: !process.env.ZIP64_TEST }, () => {
  const size = 2 ** 32 + 5
  writeFileSync(at('big'), '')
  truncateSync(at('big'), size)
  ok(run('create', at('big'), at('a.zip'), 'fail'))
  const list = spawnSync('python3', ['-c', 'import zipfile,sys; print(zipfile.ZipFile(sys.argv[1]).infolist()[0].file_size)', at('a.zip')], { encoding: 'utf8' })
  assert.equal(list.stdout.trim(), String(size), list.stderr)
  rejects(run('extract', at('a.zip'), at('out'), 'fail', size - 1), 'limit-exceeded')
})

test('more than 65535 entries use ZIP64', { skip: !process.env.ZIP64_TEST }, () => {
  mkdirSync(at('in'))
  for (let i = 0; i < 66_000; i++) writeFileSync(at('in', String(i)), '')
  assert.match(ok(run('create', at('in'), at('a.zip'), 'fail')), /^66000 /)
  const list = spawnSync('unzip', ['-Z', '-h', at('a.zip')], { encoding: 'utf8' })
  assert.match(list.stdout, /66000/)
  assert.equal(ok(run('extract', at('a.zip'), at('out'), 'fail', 0)).trim().split('\n').length, 66_000)
})
