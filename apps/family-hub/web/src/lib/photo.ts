// Prepares a photo or a PDF for upload: phone photos are scaled down and re-encoded as JPEG, then sent as base64.
const MAX_EDGE = 2500
const MAX_BYTES = 10 * 1024 * 1024

/** Size of an image scaled down so that its longest edge is at most `max`; never scaled up. */
export function fitWithin(width: number, height: number, max: number): { width: number, height: number } {
  const ratio = Math.min(1, max / Math.max(width, height))
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) }
}

/**
 * Images are redrawn on a canvas at 2500 px at most and saved as JPEG: smaller uploads, enough for the text
 * recognition, and Safari converts iPhone HEIC photos on the way. Other files (PDF) are sent as they are.
 */
export async function encodeUpload(file: File): Promise<{ fileName: string, data: string }> {
  let blob: Blob = file
  if (file.type.startsWith('image/')) {
    const bitmap = await createImageBitmap(file)
    const size = fitWithin(bitmap.width, bitmap.height, MAX_EDGE)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height)
    bitmap.close()
    blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Photo illisible.'))), 'image/jpeg', 0.9))
  }
  if (blob.size > MAX_BYTES) throw new Error('Fichier trop volumineux (10 Mo au plus).')
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Fichier illisible.'))
    reader.readAsDataURL(blob)
  })
  return { fileName: file.name, data: dataUrl.slice(dataUrl.indexOf(',') + 1) }
}
