// ZIP32, method 0 (Store). 文件名和内容均按 UTF-8 编码，所有长度均以字节计。
const UTF8 = 0x0800
const DOS_DATE = 0x0021 // 固定为 1980-01-01，重复导出同一份内容得到相同字节
const LOCAL = 30
const CENTRAL = 46
const EOCD = 22

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let crc = n
  for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  return crc
})

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff]
  return (crc ^ 0xffffffff) >>> 0
}

export function storeZip(files: Readonly<Record<string, string>>): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder()
  let directory = 0
  let directorySize = 0
  const entries = Object.entries(files).map(([filename, text]) => {
    const name = encoder.encode(filename)
    const data = encoder.encode(text)
    if (name.length > 0xffff) throw new RangeError('ZIP 文件名过长')
    const offset = directory
    directory += LOCAL + name.length + data.length
    directorySize += CENTRAL + name.length
    return { name, data, offset, crc: crc32(data) }
  })
  const end = directory + directorySize
  if (entries.length >= 0xffff || end + EOCD >= 0xffffffff) throw new RangeError('超出 ZIP32 容量')

  // 缓冲区初始化为零：无压缩、无额外字段、无注释、单磁盘。
  const bytes = new Uint8Array(end + EOCD)
  const view = new DataView(bytes.buffer)
  const u16 = (at: number, value: number) => view.setUint16(at, value, true)
  const u32 = (at: number, value: number) => view.setUint32(at, value, true)

  let central = directory
  for (const { name, data, offset, crc } of entries) {
    u32(offset, 0x04034b50)
    u16(offset + 4, 20)
    u16(offset + 6, UTF8)
    u16(offset + 12, DOS_DATE)
    u32(offset + 14, crc)
    u32(offset + 18, data.length)
    u32(offset + 22, data.length)
    u16(offset + 26, name.length)
    bytes.set(name, offset + LOCAL)
    bytes.set(data, offset + LOCAL + name.length)

    u32(central, 0x02014b50)
    u16(central + 4, 20)
    // 从“解压所需版本”到“扩展字段长度”，目录与本地头的布局完全相同。
    bytes.set(bytes.subarray(offset + 4, offset + LOCAL), central + 6)
    u32(central + 42, offset)
    bytes.set(name, central + CENTRAL)
    central += CENTRAL + name.length
  }
  u32(end, 0x06054b50)
  u16(end + 8, entries.length)
  u16(end + 10, entries.length)
  u32(end + 12, directorySize)
  u32(end + 16, directory)
  return bytes
}
