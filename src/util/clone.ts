/**
 * Structured deep clone for plain JSON-shaped values plus a small set
 * of well-known classes we use in entities (TypeRef, Uint8Array, Date).
 *
 * We can't use `structuredClone` here because TypeRef is a class and
 * structuredClone would clone it as a plain object, losing prototype.
 */
import { TypeRef } from '../EntityTypes.js';

export function clone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof TypeRef) return value as T; // immutable, share
  if (value instanceof Uint8Array) return new Uint8Array(value) as unknown as T;
  if (value instanceof Date) return new Date(value.getTime()) as unknown as T;
  if (Array.isArray(value)) {
    return value.map((v) => clone(v)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = clone(v);
  }
  return out as T;
}
