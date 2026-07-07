import fs from 'node:fs/promises'
import path from 'node:path'
import AdmZip from 'adm-zip'

/** 写死在代码中的可用图标包列表 */
export const AVAILABLE_ICON_PACKS = [
  {
    name: 'material',
    url: 'https://monika.jkloli.net/file/d033e22ae3-1783440990615-2cf04165-2d81-4c1d-9945-23864efba633.zip',
  },
] as const

const ICON_EXTENSIONS = new Set(['.svg', '.png', '.webp', '.gif', '.ico'])
const PACK_NAME_RE = /^[a-z0-9_-]+$/i
const FILE_NAME_RE = /^[a-z0-9_.-]+$/i

export const iconPacksRoot = path.resolve(import.meta.dirname, '../../data/icon-packs')

export type IconPackInfo = {
  name: string
  url: string
  installed: boolean
  iconCount: number
}

/**
 * 校验图标包名称，防止路径穿越。
 * @param name 包名
 */
export function assertValidPackName(name: string): void {
  if (!PACK_NAME_RE.test(name)) {
    throw new Error('invalid pack name')
  }
}

/**
 * 校验图标文件名，仅允许单层文件名。
 * @param file 文件名
 */
export function assertValidFileName(file: string): void {
  if (!FILE_NAME_RE.test(file) || file.includes('/') || file.includes('\\') || file.includes('..')) {
    throw new Error('invalid file name')
  }
}

/**
 * 根据扩展名返回 Content-Type。
 * @param file 文件名
 */
export function getIconContentType(file: string): string {
  const ext = path.extname(file).toLowerCase()
  switch (ext) {
    case '.svg':
      return 'image/svg+xml'
    case '.png':
      return 'image/png'
    case '.webp':
      return 'image/webp'
    case '.gif':
      return 'image/gif'
    case '.ico':
      return 'image/x-icon'
    default:
      return 'application/octet-stream'
  }
}

/**
 * 返回图标文件的绝对路径；文件不存在时返回 null。
 * @param pack 包名
 * @param file 文件名
 */
export async function resolveIconFile(pack: string, file: string): Promise<string | null> {
  assertValidPackName(pack)
  assertValidFileName(file)
  const filePath = path.join(iconPacksRoot, pack, file)
  const resolved = path.resolve(filePath)
  const packDir = path.resolve(iconPacksRoot, pack)
  if (!resolved.startsWith(packDir + path.sep)) return null
  try {
    const stat = await fs.stat(resolved)
    return stat.isFile() ? resolved : null
  } catch {
    return null
  }
}

/**
 * 生成图标的固定访问 URL。
 * @param pack 包名
 * @param file 文件名
 */
export function buildIconUrl(pack: string, file: string): string {
  return `/icon-packs/${encodeURIComponent(pack)}/${encodeURIComponent(file)}`
}

function getPackDir(name: string): string {
  assertValidPackName(name)
  return path.join(iconPacksRoot, name)
}

async function isInstalled(name: string): Promise<boolean> {
  try {
    const stat = await fs.stat(getPackDir(name))
    return stat.isDirectory()
  } catch {
    return false
  }
}

async function countIcons(name: string): Promise<number> {
  if (!(await isInstalled(name))) return 0
  const files = await fs.readdir(getPackDir(name))
  return files.filter((f) => ICON_EXTENSIONS.has(path.extname(f).toLowerCase())).length
}

/**
 * 列出所有可用图标包及安装状态。
 */
export async function listPacks(): Promise<IconPackInfo[]> {
  return Promise.all(
    AVAILABLE_ICON_PACKS.map(async (pack) => ({
      name: pack.name,
      url: pack.url,
      installed: await isInstalled(pack.name),
      iconCount: await countIcons(pack.name),
    })),
  )
}

/**
 * 列出已安装包内的图标文件名。
 * @param name 包名
 */
export async function listIcons(name: string): Promise<string[]> {
  if (!(await isInstalled(name))) {
    throw new Error('pack not installed')
  }
  const files = await fs.readdir(getPackDir(name))
  return files
    .filter((f) => ICON_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b))
}

/**
 * 若 zip 内所有条目共享同一顶层目录，则去掉该前缀。
 * @param entryNames zip 内条目路径列表
 */
function detectRootPrefix(entryNames: string[]): string {
  const normalized = entryNames
    .map((n) => n.replace(/\\/g, '/'))
    .filter((n) => n.length > 0)

  if (!normalized.length) return ''

  const firstSegments = normalized.map((n) => n.split('/')[0])
  const root = firstSegments[0]
  const allShareRoot = normalized.every((n) => n.startsWith(`${root}/`) || n === root)
  const hasNested = normalized.some((n) => n.includes('/'))

  return allShareRoot && hasNested ? `${root}/` : ''
}

/**
 * 从网络下载 zip 并解压到本地图标包目录。
 * @param name 包名
 */
export async function installPack(name: string): Promise<{ name: string; iconCount: number }> {
  const pack = AVAILABLE_ICON_PACKS.find((p) => p.name === name)
  if (!pack) throw new Error('pack not found')

  assertValidPackName(name)
  const packDir = getPackDir(name)
  await fs.mkdir(iconPacksRoot, { recursive: true })

  const res = await fetch(pack.url)
  if (!res.ok) throw new Error(`download failed: ${res.status}`)

  const buffer = Buffer.from(await res.arrayBuffer())
  const zip = new AdmZip(buffer)
  const entries = zip.getEntries().filter((e) => !e.isDirectory)

  if (!entries.length) throw new Error('zip is empty')

  const entryNames = entries.map((e) => e.entryName)
  const rootPrefix = detectRootPrefix(entryNames)

  const tempDir = path.join(iconPacksRoot, `.tmp-${name}-${Date.now()}`)
  await fs.mkdir(tempDir, { recursive: true })

  try {
    for (const entry of entries) {
      const relative = entry.entryName.replace(/\\/g, '/')
      const stripped = rootPrefix && relative.startsWith(rootPrefix)
        ? relative.slice(rootPrefix.length)
        : relative

      if (!stripped || stripped.includes('/')) continue

      const ext = path.extname(stripped).toLowerCase()
      if (!ICON_EXTENSIONS.has(ext)) continue

      assertValidFileName(stripped)
      await fs.writeFile(path.join(tempDir, stripped), entry.getData())
    }

    const saved = await fs.readdir(tempDir)
    if (!saved.length) throw new Error('no icon files found in zip')

    await fs.rm(packDir, { recursive: true, force: true })
    await fs.rename(tempDir, packDir)

    return { name, iconCount: saved.length }
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true })
  }
}

/**
 * 卸载已安装的图标包。
 * @param name 包名
 */
export async function removePack(name: string): Promise<void> {
  const pack = AVAILABLE_ICON_PACKS.find((p) => p.name === name)
  if (!pack) throw new Error('pack not found')
  if (!(await isInstalled(name))) throw new Error('pack not installed')
  await fs.rm(getPackDir(name), { recursive: true, force: true })
}
