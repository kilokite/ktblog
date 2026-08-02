import fs from 'node:fs'
import path from 'node:path'
import AdmZip from 'adm-zip'
import { createMemCache } from './mem-cache.js'

/** 图标显示尺寸：sm 为现状默认，lg 为大表情 */
export type IconSize = 'sm' | 'lg'

/**
 * 图标包内可选的 config.json 配置（位于包根目录，随 zip 一起打包）。
 * 示例：`{ "size": "lg", "groups": { "微博小表情": { "size": "sm" } } }`
 */
type PackConfig = {
  /** 包级默认显示尺寸，不配置时为 sm */
  size?: IconSize
  /** 分组级尺寸覆盖，键为分组名（包内一级子文件夹） */
  groups?: Record<string, { size?: IconSize }>
}

/** 可用图标包列表（目前写死在代码中） */
export const AVAILABLE_ICON_PACKS = [
  {
    name: 'material',
    url: 'https://monika.jkloli.net/file/d033e22ae3-1783440990615-2cf04165-2d81-4c1d-9945-23864efba633.zip',
  },
  {
    name: '网络表情包',
    url: 'https://monika.jkloli.net/file/d033e22ae3-1783443729823-304b21e2-5eda-4b8a-ab7a-cbf992ad4d75.zip',
  },
  {
    name: 'VTuber风格Logo',
    url: 'https://monika.jkloli.net/file/d033e22ae3-1785692083340-0182150f-6bc7-4c8c-9b35-b0610ae3f940.zip',
  },
  {
    name: 'VTuber风格Logo(new)',
    url: 'https://monika.jkloli.net/file/d033e22ae3-1785694530313-5a2cfd1e-39bb-4497-8253-7c07bbdef9a0.zip',
  },
] as const

/** 图标包内配置文件的文件名 */
const PACK_CONFIG_FILE = 'config.json'

/** 图标包解压后的存储根目录 */
export const iconPacksDir = path.resolve(import.meta.dirname, '../../data/icon-packs')

const IMAGE_EXTENSIONS = new Set(['.svg', '.png', '.webp', '.gif', '.ico', '.jpg', '.jpeg'])

/** 校验包名/文件名是否安全（不含路径分隔符与相对路径），防止路径穿越 */
export function isSafeName(name: string): boolean {
  return name.length > 0 && !name.includes('/') && !name.includes('\\') && !name.includes('..')
}

function packDir(name: string): string {
  return path.join(iconPacksDir, name)
}

function isInstalled(name: string): boolean {
  return fs.existsSync(packDir(name))
}

function listImageFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && IMAGE_EXTENSIONS.has(path.extname(e.name).toLowerCase()))
    .map((e) => e.name)
    .sort()
}

function parseSize(value: unknown): IconSize | undefined {
  return value === 'sm' || value === 'lg' ? value : undefined
}

/** 包配置缓存，键为包名；安装/卸载时失效 */
const packConfigCache = createMemCache<PackConfig>('icon-pack-config')

/**
 * 读取已安装图标包根目录下的 config.json，结果缓存在内存中。
 * @param name 图标包名
 * @returns 解析并校验后的配置；文件不存在或格式非法时返回空配置
 */
function readPackConfig(name: string): PackConfig {
  return packConfigCache.getOrSet(name, () => parsePackConfig(name))
}

function parsePackConfig(name: string): PackConfig {
  try {
    const raw = JSON.parse(
      fs.readFileSync(path.join(packDir(name), PACK_CONFIG_FILE), 'utf-8'),
    ) as { size?: unknown; groups?: Record<string, { size?: unknown }> }
    const groups: NonNullable<PackConfig['groups']> = {}
    if (raw.groups && typeof raw.groups === 'object') {
      for (const [group, value] of Object.entries(raw.groups)) {
        const size = parseSize(value?.size)
        if (size) groups[group] = { size }
      }
    }
    return { size: parseSize(raw.size), groups }
  } catch {
    return {}
  }
}

/**
 * 按优先级解析显示尺寸：分组级配置 > 包级配置 > 默认 sm。
 * @param config 包内 config.json 解析结果
 * @param group 分组名（可选）
 * @returns 显示尺寸
 */
function sizeFromConfig(config: PackConfig, group?: string | null): IconSize {
  if (group && config.groups?.[group]?.size) return config.groups[group].size
  return config.size ?? 'sm'
}

export type IconEntryList = {
  /** 包内的一级分组（子文件夹），icon 为组内第一个图标文件名 */
  groups: { name: string; icon: string | null; iconCount: number; size: IconSize }[]
  /** 当前层级的图标文件名 */
  icons: string[]
  /** 当前层级图标的显示尺寸 */
  size: IconSize
}

/** 目录扫描结果缓存，键为 `包名/分组名`；安装/卸载时整体失效 */
const iconListCache = createMemCache<IconEntryList>('icon-pack-icons')

/**
 * 列出包内的图标与分组，结果缓存在内存中（安装/卸载时失效）。
 * @param name 图标包名
 * @param group 分组名（子文件夹）；不传时列出包根目录的图标与所有分组
 * @returns 分组列表与图标文件名列表；包或分组不存在时返回空结果
 */
export function listIcons(name: string, group?: string): IconEntryList {
  const empty: IconEntryList = { groups: [], icons: [], size: 'sm' }
  if (!isSafeName(name) || !isInstalled(name)) return empty
  if (group !== undefined && !isSafeName(group)) return empty
  return iconListCache.getOrSet(`${name}/${group ?? ''}`, () => scanIcons(name, group))
}

/** 实际执行目录扫描，构建 {@link IconEntryList}（`listIcons` 的缓存未命中路径） */
function scanIcons(name: string, group?: string): IconEntryList {
  const config = readPackConfig(name)

  if (group !== undefined) {
    return {
      groups: [],
      icons: listImageFiles(path.join(packDir(name), group)),
      size: sizeFromConfig(config, group),
    }
  }

  const base = packDir(name)
  const groups: IconEntryList['groups'] = []
  const icons: string[] = []
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const files = listImageFiles(path.join(base, entry.name))
      groups.push({
        name: entry.name,
        icon: files[0] ?? null,
        iconCount: files.length,
        size: sizeFromConfig(config, entry.name),
      })
    } else if (IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      icons.push(entry.name)
    }
  }
  groups.sort((a, b) => a.name.localeCompare(b.name))
  icons.sort()
  return { groups, icons, size: sizeFromConfig(config) }
}

/**
 * 列出所有可用图标包及其安装状态。
 * @returns 包含名称、是否安装、图标数量（含分组内）的数组
 */
export function listPacks() {
  return AVAILABLE_ICON_PACKS.map((pack) => {
    const installed = isInstalled(pack.name)
    let iconCount = 0
    if (installed) {
      const { groups, icons } = listIcons(pack.name)
      iconCount = icons.length + groups.reduce((sum, g) => sum + g.iconCount, 0)
    }
    const size: IconSize = installed ? sizeFromConfig(readPackConfig(pack.name)) : 'sm'
    return { name: pack.name, installed, iconCount, size }
  })
}

/**
 * 下载并安装图标包：拉取 zip、解压到存储目录，只保留图片文件与根目录的 config.json。
 * 若 zip 内所有条目共享同一个根目录，则先剥离该根目录；
 * 剥离后保留一级子文件夹作为图标分组，更深的层级拍平到所属分组。
 * @param name 图标包名，必须在 AVAILABLE_ICON_PACKS 中
 * @returns 安装后的图标数量（不含 config.json）
 */
export async function installPack(name: string): Promise<number> {
  const pack = AVAILABLE_ICON_PACKS.find((p) => p.name === name)
  if (!pack) throw new Error(`unknown icon pack: ${name}`)

  const res = await fetch(pack.url)
  if (!res.ok) throw new Error(`download failed: ${res.status}`)
  const buffer = Buffer.from(await res.arrayBuffer())

  const zip = new AdmZip(buffer)
  const files = zip.getEntries().filter((e) => !e.isDirectory)

  // 检测所有条目是否包在同一个根目录里（常见的 zip 打包方式）
  const relPaths = files.map((e) => e.entryName.replaceAll('\\', '/'))
  const firstSegment = relPaths[0]?.split('/')[0]
  const hasCommonRoot =
    !!firstSegment &&
    relPaths.every((p) => p.includes('/') && p.split('/')[0] === firstSegment)

  const dir = packDir(name)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  packConfigCache.delete(name)
  iconListCache.clear()

  let count = 0
  for (let i = 0; i < files.length; i++) {
    let rel = relPaths[i]
    if (hasCommonRoot) rel = rel.slice(firstSegment.length + 1)

    const parts = rel.split('/').filter(Boolean)
    if (!parts.length) continue
    const fileName = parts[parts.length - 1]
    if (!isSafeName(fileName)) continue

    // 包根目录的 config.json 是尺寸等配置，原样保留
    if (parts.length === 1 && fileName === PACK_CONFIG_FILE) {
      fs.writeFileSync(path.join(dir, fileName), files[i].getData())
      continue
    }

    if (!IMAGE_EXTENSIONS.has(path.extname(fileName).toLowerCase())) continue

    // 一级子文件夹作为分组，更深层级拍平进该分组
    const group = parts.length >= 2 ? parts[0] : null
    if (group && !isSafeName(group)) continue

    const targetDir = group ? path.join(dir, group) : dir
    fs.mkdirSync(targetDir, { recursive: true })
    fs.writeFileSync(path.join(targetDir, fileName), files[i].getData())
    count++
  }
  return count
}

/**
 * 卸载图标包（删除解压目录）。
 * @param name 图标包名
 */
export function removePack(name: string): void {
  if (!isSafeName(name)) throw new Error(`invalid pack name: ${name}`)
  fs.rmSync(packDir(name), { recursive: true, force: true })
  packConfigCache.delete(name)
  iconListCache.clear()
}

/**
 * 校验并归一化 hex 颜色。
 * @param input 颜色字符串，支持 3/4/6/8 位 hex，可省略前导 #
 * @returns 归一化后的 `#xxxxxx` 形式；非法输入返回 null
 */
export function normalizeHexColor(input: string): string | null {
  const hex = input.startsWith('#') ? input.slice(1) : input
  if (!/^[0-9a-fA-F]+$/.test(hex)) return null
  if (![3, 4, 6, 8].includes(hex.length)) return null
  return `#${hex.toLowerCase()}`
}

/**
 * 给 SVG 染色：替换 currentColor，并在根元素上设置 fill（覆盖原有根级 fill）。
 * 子元素显式声明的 fill（如多色图标）不会被修改。
 * @param svg SVG 源码
 * @param color 归一化后的 hex 颜色
 * @returns 染色后的 SVG 源码
 */
export function colorizeSvg(svg: string, color: string): string {
  return svg
    .replaceAll('currentColor', color)
    .replace(/<svg\b([^>]*)>/, (_match, attrs: string) => {
      const cleaned = attrs.replace(/\s*fill="[^"]*"/, '')
      return `<svg${cleaned} fill="${color}">`
    })
}
