import { api } from './server'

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
 * 上传单个文件：向后端取签名 URL → 直传 OSS → 回后端登记记录。
 * @param file 待上传的图片文件
 * @returns 登记成功的图片记录，任一步失败返回 null
 */
export async function uploadImage(file: File): Promise<ImageItem | null> {
  const presignRes = await api.images.presign.$post({
    json: { filename: file.name, mimeType: file.type },
  })
  if (!presignRes.ok) return null
  const { key, uploadUrl } = await presignRes.json()

  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!putRes.ok) return null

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
  if (!completeRes.ok) return null
  return (await completeRes.json()) as ImageItem
}
