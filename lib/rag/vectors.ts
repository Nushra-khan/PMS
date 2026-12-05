/** Must match the vector(768) column in review_context_chunks. */
export const EMBEDDING_DIMENSIONS = 768;

/** pgvector's text format: [0.1,0.2,...] */
export function toVectorLiteral(vector: number[]) {
  return `[${vector.map((value) => (Number.isFinite(value) ? value : 0)).join(",")}]`;
}
