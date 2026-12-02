export interface ProcessedDocumentFile {
  name: string;
  size: string;
  dataUrl: string;
  type: string;
}

export const formatUploadSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const readAsDataUrl = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });

const compressImageDataUrl = (dataUrl: string, maxDimension = 1280, quality = 0.78): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = dataUrl;
  });

/**
 * Safely processes and compresses uploaded documents (JPG/PNG/WebP/PDF) so mobile camera
 * photos never fail validation or exceed serverless upload limits.
 */
export async function processDocumentFile(
  file: File,
  label: string
): Promise<ProcessedDocumentFile> {
  const isImage = file.type.startsWith('image/');

  if (isImage) {
    if (file.size > 10 * 1024 * 1024) {
      throw new Error(`${label} image must be less than 10MB.`);
    }
    const rawDataUrl = await readAsDataUrl(file);
    // Compress any image larger than 280KB to keep combined payload safely under serverless limits
    const finalDataUrl =
      file.size > 280 * 1024 ? await compressImageDataUrl(rawDataUrl, 1280, 0.78) : rawDataUrl;
    const approxBytes = Math.round((finalDataUrl.length * 3) / 4);
    return {
      name: file.name,
      size: formatUploadSize(approxBytes),
      dataUrl: finalDataUrl,
      type: finalDataUrl.startsWith('data:image/jpeg') ? 'image/jpeg' : file.type,
    };
  }

  // PDF or non-image documents must remain under 1.5MB so 4 docs stay under 4.5MB serverless cap
  if (file.size > 1.5 * 1024 * 1024) {
    throw new Error(`${label} PDF size must be less than 1.5MB.`);
  }

  const dataUrl = await readAsDataUrl(file);
  return {
    name: file.name,
    size: formatUploadSize(file.size),
    dataUrl,
    type: file.type,
  };
}
