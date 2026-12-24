// Pictures from this computer, pasted, dropped, or chosen. Each is downscaled and embedded as a
// data URL until Phase 5 can write it to the repository.
import { toast } from "@/components/ui/toast";

/** The long edge an embedded image is clamped to before encoding. */
const MAX_EDGE = 1600;
/** What an embedded image may weigh, roughly, before the insert is refused. */
const MAX_BYTES = 1_500_000;

/**
 * Reads an image file as a data URL, shrinking it to fit first. Animated GIFs
 * pass through untouched, since a canvas would flatten them.
 */
async function embedImage(file: File): Promise<string> {
  const bitmap = await readBitmap(file);
  if (!bitmap) return readAsDataUrl(file);

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  const encoded = canvas.toDataURL("image/jpeg", 0.82);
  // A tiny original is better kept as it came.
  return encoded.length < file.size * 1.2 || scale < 1 ? encoded : readAsDataUrl(file);
}

async function readBitmap(file: File): Promise<ImageBitmap | null> {
  if (file.type === "image/gif" || file.type === "image/svg+xml") return null;
  try {
    return await createImageBitmap(file);
  } catch {
    return null;
  }
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result as string), false);
    reader.addEventListener("error", () => reject(reader.error), false);
    reader.readAsDataURL(file);
  });
}

/** What cameras, phones, and screenshots call every picture. */
const SAYS_NOTHING = new Set(
  "image img photo picture pic scan screen shot screenshot cleanshot pasted untitled copy at am pm dsc dscn pxl".split(
    " ",
  ),
);

/** A picture's name as the start of its description, when somebody named it. */
export function describeFile(name: string) {
  const words = name
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[\s_-]+/g, " ")
    .trim();
  const said = words.match(/\p{L}{2,}/gu)?.some((w) => !SAYS_NOTHING.has(w.toLowerCase()));
  return said ? words : "";
}

/** Embeds every image in a list, refusing anything that stays too large. */
export async function embedImages(files: File[]): Promise<{ src: string; alt: string }[]> {
  const images = files.filter((f) => f.type.startsWith("image/"));
  const embedded: { src: string; alt: string }[] = [];
  for (const file of images) {
    const src = await embedImage(file).catch(() => null);
    if (!src) {
      toast.add({
        title: `${file.name} couldn’t be read`,
        description: "Try again, or link to the picture instead.",
      });
      continue;
    }
    if (src.length > MAX_BYTES) {
      toast.add({
        title: "Image too large to embed",
        description: `${file.name} is still over 1.5 MB after shrinking. Link to it instead.`,
      });
      continue;
    }
    embedded.push({ src, alt: describeFile(file.name) });
  }
  return embedded;
}
