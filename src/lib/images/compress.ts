import imageCompression from "browser-image-compression"

export async function compressToWebP(file: File): Promise<File> {
  return imageCompression(file, {
    maxWidthOrHeight: 1600,
    fileType: "image/webp",
    initialQuality: 0.82,
    useWebWorker: true,
  })
}
