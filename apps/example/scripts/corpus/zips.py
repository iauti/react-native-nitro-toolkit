"""ZIP oracle and special-archive maker for the corpus (Python standard library only).

  python3 zips.py inspect <archive>          JSON: entries with raw names, sizes, CRC-32, SHA-256
  python3 zips.py make <kind> <out> [src]    writes one special archive
"""
import hashlib
import io
import json
import os
import struct
import sys
import zipfile


UTF8_FLAG = 0x800


def raw_name(info):
    # Python decodes names without the UTF-8 flag as CP437; encoding back gives the stored bytes.
    return info.filename.encode('utf-8' if info.flag_bits & UTF8_FLAG else 'cp437')


def strict_utf8(raw):
    try:
        return raw.decode('utf-8')
    except UnicodeDecodeError:
        return None


def inspect(path):
    result = {'path': path, 'ok': True, 'error': None, 'entries': []}
    try:
        archive = zipfile.ZipFile(path)
    except Exception as error:  # noqa: BLE001 - every failure is an oracle answer
        return {**result, 'ok': False, 'error': f'{type(error).__name__}: {error}'}
    with archive:
        result['comment'] = len(archive.comment)
        for info in archive.infolist():
            raw = raw_name(info)
            entry = {
                'rawHex': raw.hex(),
                'utf8': raw.decode('utf-8', 'replace'),
                'utf8Strict': strict_utf8(raw),
                'cp437': raw.decode('cp437'),
                'flagUtf8': bool(info.flag_bits & UTF8_FLAG),
                'size': info.file_size,
                'compressedSize': info.compress_size,
                'crc32': info.CRC,
                'method': info.compress_type,
                'encrypted': bool(info.flag_bits & 1),
                'isDirectory': info.filename.endswith('/') or info.filename.endswith('\\'),
                'unixMode': info.external_attr >> 16,
                'createSystem': info.create_system,
                'sha256': None,
                'readError': None,
            }
            if not entry['isDirectory'] and not entry['encrypted']:
                try:
                    digest = hashlib.sha256()
                    with archive.open(info) as stream:
                        for chunk in iter(lambda: stream.read(1 << 20), b''):
                            digest.update(chunk)
                    entry['sha256'] = digest.hexdigest()
                except Exception as error:  # noqa: BLE001
                    entry['readError'] = f'{type(error).__name__}: {error}'
            result['entries'].append(entry)
    return result


def tree_items(src):
    """Files and directories below src, sorted, with names relative to src."""
    items = []
    for root, dirs, files in os.walk(src):
        dirs.sort()
        rel_root = os.path.relpath(root, src)
        if rel_root != '.':
            items.append((rel_root.replace(os.sep, '/') + '/', None))
        for name in sorted(files):
            path = os.path.join(root, name)
            items.append((os.path.relpath(path, src).replace(os.sep, '/'), path))
    return items


def write_tree(out, src, compression):
    with zipfile.ZipFile(out, 'w', compression) as archive:
        for name, path in tree_items(src):
            if path is None:
                archive.writestr(zipfile.ZipInfo(name), b'')
            else:
                archive.write(path, name)


def patch_names(out, replacements, clear_utf8_flag):
    """Rewrites entry names in place (same byte length) and optionally clears the UTF-8 flag."""
    data = bytearray(open(out, 'rb').read())
    for signature, flag_at, name_len_at, header_size in ((b'PK\x03\x04', 6, 26, 30), (b'PK\x01\x02', 8, 28, 46)):
        at = data.find(signature)
        while at != -1:
            name_len = struct.unpack_from('<H', data, at + name_len_at)[0]
            start = at + header_size
            name = bytes(data[start:start + name_len])
            if name in replacements:
                new = replacements[name]
                assert len(new) == len(name)
                data[start:start + name_len] = new
            if clear_utf8_flag:
                flags = struct.unpack_from('<H', data, at + flag_at)[0]
                struct.pack_into('<H', data, at + flag_at, flags & ~UTF8_FLAG)
            at = data.find(signature, at + 4)
    open(out, 'wb').write(data)


class Unseekable(io.RawIOBase):
    """A write-only stream without tell/seek, so zipfile writes data descriptors (flag bit 3)."""

    def __init__(self, target):
        self.target = target

    def writable(self):
        return True

    def write(self, data):
        return self.target.write(data)


def make(kind, out, src=None):
    deflated, stored = zipfile.ZIP_DEFLATED, zipfile.ZIP_STORED
    if kind == 'py-stored':
        return write_tree(out, src, stored)
    if kind == 'py-deflated':
        return write_tree(out, src, deflated)
    if kind == 'py-zip64-many':
        # More than 65,535 entries: the end record needs ZIP64.
        with zipfile.ZipFile(out, 'w', stored) as archive:
            for index in range(65_600):
                archive.writestr(f'd{index // 1000:02d}/f{index:05d}.txt', f'{index}\n')
        return None
    if kind == 'empty':
        zipfile.ZipFile(out, 'w').close()
        return None
    if kind == 'unicode-flag':
        with zipfile.ZipFile(out, 'w', deflated) as archive:
            for name in ('café.txt', 'Ünïcödé/日本語.txt', '📷 photo 🎉.txt', 'Ελληνικά.txt'):
                archive.writestr(name, name.encode('utf-8'))
        return None
    if kind == 'unicode-noflag':
        make('unicode-flag', out)
        return patch_names(out, {}, clear_utf8_flag=True)
    if kind == 'cp437-noflag':
        # Old Windows tools: CP437 bytes and no flag. Written with ASCII placeholders, then patched.
        placeholders = {}
        with zipfile.ZipFile(out, 'w', deflated) as archive:
            for real in ('Ärger.txt', 'Öl & Fässer.txt'):
                raw = real.encode('cp437')
                placeholder = bytes(byte if byte < 0x80 else ord('_') for byte in raw)
                placeholders[placeholder] = raw
                archive.writestr(placeholder.decode(), real.encode('utf-8'))
        return patch_names(out, placeholders, clear_utf8_flag=True)
    if kind == 'slip-dotdot':
        names = ['ok.txt', '../evil.txt']
    elif kind == 'slip-absolute':
        names = ['ok.txt', '/evil.txt']
    elif kind == 'slip-nested':
        names = ['ok.txt', 'a/b/../../../evil.txt']
    elif kind == 'slip-backslash':
        names = ['ok.txt', '..\\evil.txt']
    elif kind == 'duplicate':
        names = ['same.txt', 'same.txt']
    elif kind == 'case-collision':
        names = ['Readme.txt', 'README.txt']
    elif kind == 'file-dir-conflict':
        names = ['x', 'x/y.txt']
    elif kind == 'windows-backslash':
        names = ['dir\\sub\\file.txt', 'dir\\other.txt']
    elif kind == 'dot-entries':
        names = ['./', './a.txt', 'b/./c.txt', 'b//d.txt']
    else:
        names = None
    if names is not None:
        with zipfile.ZipFile(out, 'w', deflated) as archive:
            for index, name in enumerate(names):
                info = zipfile.ZipInfo(name)
                info.compress_type = deflated
                archive.writestr(info, b'' if name.endswith('/') else f'{name} #{index}\n'.encode())
        return None
    if kind == 'bzip2':
        with zipfile.ZipFile(out, 'w', zipfile.ZIP_BZIP2) as archive:
            archive.writestr('bz.txt', b'bzip2 ' * 1000)
        return None
    if kind == 'data-descriptor':
        with open(out, 'wb') as target:
            with zipfile.ZipFile(Unseekable(target), 'w', deflated) as archive:
                archive.writestr('streamed/one.txt', b'one ' * 5000)
                archive.writestr('streamed/two.bin', bytes(range(256)) * 300)
        return None
    if kind == 'comment':
        # GitHub source archives carry the commit id as a comment; this one is 2 KB.
        with zipfile.ZipFile(out, 'w', deflated) as archive:
            archive.comment = ('commit 0123456789abcdef ' * 85).encode()
            archive.writestr('commented.txt', b'the archive has a long comment\n')
        return None
    if kind == 'bomb':
        with zipfile.ZipFile(out, 'w', deflated, compresslevel=9) as archive:
            with archive.open('zeros.bin', 'w') as stream:
                block = bytes(1 << 20)
                for _ in range(64):
                    stream.write(block)
        return None
    if kind == 'nested':
        inner = io.BytesIO()
        with zipfile.ZipFile(inner, 'w', deflated) as archive:
            archive.writestr('inner/deep.txt', b'inside the inner archive\n')
        with zipfile.ZipFile(out, 'w', deflated) as archive:
            archive.writestr('inner.zip', inner.getvalue())
            archive.writestr('outer.txt', b'outer\n')
        return None
    if kind == 'corrupt-data':
        with zipfile.ZipFile(out, 'w', deflated) as archive:
            archive.writestr('damaged.txt', ('line of text that compresses\n' * 4000).encode())
        data = bytearray(open(out, 'rb').read())
        middle = 30 + len('damaged.txt') + 200
        data[middle] ^= 0xFF
        open(out, 'wb').write(data)
        return None
    raise SystemExit(f'unknown kind {kind}')


if __name__ == '__main__':
    command = sys.argv[1]
    if command == 'inspect':
        print(json.dumps(inspect(sys.argv[2])))
    elif command == 'make':
        make(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None)
    else:
        raise SystemExit(f'unknown command {command}')
