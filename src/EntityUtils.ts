/**
 * Entity helpers — pure functions over the entity types defined in
 * EntityTypes.ts. These run on both client and server.
 */
import type { ElementEntity, SomeEntity, TypeRef } from './EntityTypes.js';

/** Maximum value any generated ID can take (12 z's). */
export const GENERATED_MAX_ID = 'zzzzzzzzzzzz';

/** Minimum value any generated ID can take (12 dashes). */
export const GENERATED_MIN_ID = '------------';

/**
 * Compare two `[listId, elementId]` tuples for equality. We keep them
 * as plain string tuples rather than wrapping in a class so they can
 * be compared structurally.
 */
export function isSameId(
  a: string | readonly [string, string],
  b: string | readonly [string, string],
): boolean {
  if (typeof a === 'string' && typeof b === 'string') return a === b;
  if (typeof a !== 'string' && typeof b !== 'string') {
    return a[0] === b[0] && a[1] === b[1];
  }
  return false;
}

/** Extract the element-id portion of an id (or pass through string ids). */
export function elementIdPart(id: string | readonly [string, string]): string {
  return typeof id === 'string' ? id : id[1];
}

/** Extract the list-id portion of a list-element id. Throws on string ids. */
export function listIdPart(id: readonly [string, string]): string {
  return id[0];
}

/** Type guard: is this entity an instance of `type`? */
export function assertIsEntity<T extends SomeEntity>(
  entity: SomeEntity,
  type: TypeRef<T>,
): entity is T {
  return entity._type.app === type.app && entity._type.type === type.type;
}

/** Curried form: produces a guard you can pass to filter/find. */
export function assertIsEntity2<T extends SomeEntity>(
  type: TypeRef<T>,
): (entity: SomeEntity) => entity is T {
  return (e): e is T => assertIsEntity(e, type);
}

/**
 * Remove some hidden technical fields from the entity.
 *
 * Only use for new entities; the entity won't be usable for updates
 * anymore after this. The removal applies recursively to any nested
 * objects (aggregates) the entity contains.
 */
const TECHNICAL_PREFIXES = ['_finalEncrypted', '_defaultEncrypted', '_errors'] as const;

function isTechnicalField(key: string): boolean {
  return TECHNICAL_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function stripTechnicalFields(obj: Record<string, unknown>): void {
  for (const key of Object.keys(obj)) {
    if (isTechnicalField(key)) {
      delete obj[key];
    } else {
      const val = obj[key];
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
            stripTechnicalFields(item as Record<string, unknown>);
          }
        }
      } else if (val !== null && typeof val === 'object') {
        stripTechnicalFields(val as Record<string, unknown>);
      }
    }
  }
}

export function removeTechnicalFields<E extends ElementEntity>(entity: E): void {
  stripTechnicalFields(entity as unknown as Record<string, unknown>);
}
