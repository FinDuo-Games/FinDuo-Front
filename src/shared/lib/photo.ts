/** Abre uma imagem escolhida pelo usuário, corta no formato pedido e reduz pra caber no armazenamento local. */
export async function readPhoto(file: File, width = 480, ratio = 1): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.')
  const bmp = await createImageBitmap(file)
  const height = Math.round(width * ratio)
  const target = width / height
  let sw = bmp.width
  let sh = bmp.height
  if (sw / sh > target) sw = sh * target
  else sh = sw / target
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, width, height)
  bmp.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}
