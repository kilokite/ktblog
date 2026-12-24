import { api } from './server'
import { extractErrorMessage } from './lib/format'

/** 图床图片记录（与 server 端 image 表字段一致） */
export interface ImageItem {
  id: string
  key: string
  filename: string
  mimeType: string
  size: number
  width: number | null
  height: number | null
  createdAt: string
  url: string
}

export type UploadImageResult =
  | { ok: true; item: ImageItem }
  | { ok: false; error: string }

/**
 * 读取图片文件的像素尺寸。
 * @param file 图片文件
 * @returns 宽高，SVG 等无法解析时返回 null
 */
function measureImage(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img.naturalWidth ? { width: img.naturalWidth, height: img.naturalHeight } : null)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.src = url
  })
}

/**
 * 上传单个图片文件：获取预签名 URL → 直传 OSS → 回写图片记录。
 * @param file 待上传的图片文件
 * @returns 上传结果，包含成功后的图片记录或明确的失败原因
 */
export async function uploadImage(file: File): Promise<UploadImageResult> {
  if (!file.type.startsWith('image/')) {
    return { ok: false, error: `「${file.name}」不是有效的图片文件` }
  }

  try {
    const presignRes = await api.images.presign.$post({
      json: { filename: file.name, mimeType: file.type },
    })
    if (!presignRes.ok) {
      const msg = await extractErrorMessage(presignRes, '获取上传签名失败')
      return { ok: false, error: msg }
    }
    const { key, uploadUrl } = await presignRes.json()

    let putRes: Response
    try {
      putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      })
    } catch {
      return { ok: false, error: '直传 OSS 失败，请检查网络或 Bucket 跨域（CORS）配置' }
    }
    if (!putRes.ok) {
      return { ok: false, error: `OSS 返回错误（HTTP ${putRes.status}）` }
    }

    const dims = await measureImage(file)
    const completeRes = await api.images.$post({
      json: {
        key,
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        width: dims?.width ?? null,
        height: dims?.height ?? null,
      },
    })
    if (!completeRes.ok) {
      const msg = await extractErrorMessage(completeRes, '登记图片记录失败')
      return { ok: false, error: msg }
    }

    return { ok: true, item: (await completeRes.json()) as ImageItem }
  } catch {
    return { ok: false, error: '上传过程发生网络错误' }
  }
}
