import { writeObject, readObject } from "./objectStore.js";

/**
 * Blob objects store raw file *content only* — never the filename. The
 * filename lives in the Tree entry that points at the blob. This is why
 * renaming a file to a different name with unchanged content doesn't
 * create a new blob: the content (and therefore the hash) didn't change.
 *
 * Interview line: "A blob is just `sha256("blob " + length + "\0" + bytes)`
 * used as the address for those exact bytes. Filenames are metadata that
 * belongs to the tree, not the content."
 */
export async function writeBlob(objectsDir: string, content: Buffer): Promise<string> {
  return writeObject(objectsDir, "blob", content);
}

export async function readBlob(objectsDir: string, hash: string): Promise<Buffer> {
  const obj = await readObject(objectsDir, hash);
  if (obj.type !== "blob") {
    throw new Error(`object ${hash} is not a blob (found ${obj.type})`);
  }
  return obj.content;
}
