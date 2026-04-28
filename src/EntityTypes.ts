/**
 * Marker for a strongly-typed reference to a particular entity type
 * (the `app` + `type` pair identify the schema; the `T` parameter
 * is phantom).
 */
export class TypeRef<T> {
  readonly app: string;
  readonly type: string;
  // phantom — keeps generic parameter from being erased by TS.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  declare readonly _phantom: T;
  constructor(app: string, type: string) {
    this.app = app;
    this.type = type;
  }
}

/** Shared base shape for both top-level entities and nested aggregates. */
export interface BaseEntity {
  _id: unknown;
  _type: TypeRef<unknown>;
}

/** Top-level entity stored on the server. Always has these fields. */
export interface ElementEntity extends BaseEntity {
  _ownerGroup: string | null;
  _ownerEncSessionKey: Uint8Array | null;
}

/** Either an ElementEntity or a ListElement (we don't model the latter here). */
export type SomeEntity = ElementEntity;
