// Shrinks a chosen picture in the browser before upload: a square of at most 320 px,
// the whole image fitted inside it (nothing cropped). Keeps uploads small and fast.
const MAX_INPUT_BYTES = 8 * 1024 * 1024
const SIZE = 320

export async function prepareLogo(file) {
  if (!file) throw new Error('Choose an image first.')
  if (!/^image\/(png|jpeg|webp|gif|bmp)$/.test(file.type)) throw new Error('Choose a PNG, JPEG or WebP image.')
  if (file.size > MAX_INPUT_BYTES) throw new Error('This image is larger than 8 MB. Choose a smaller one.')

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('This file could not be opened as an image.'))
      el.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, SIZE, SIZE)
    const scale = Math.min(SIZE / img.width, SIZE / img.height, 1) || 1
    const w = Math.round(img.width * scale)
    const h = Math.round(img.height * scale)
    ctx.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h)
    // WebP where the browser can make it, otherwise PNG (the data URL says which)
    const webp = canvas.toDataURL('image/webp', 0.88)
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
