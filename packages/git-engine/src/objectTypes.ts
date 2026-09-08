/** The four object kinds our engine understands. Tag objects are supported
 * at the type level now; annotated-tag creation is a small future addition
 * on top of the same object-store primitives. */
export type OrbitObjectType = "blob" | "tree" | "commit" | "tag";

export interface OrbitObject {
  type: OrbitObjectType;
  content: Buffer;
}
