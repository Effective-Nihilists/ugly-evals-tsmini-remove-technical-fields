import { describe, it, expect } from 'vitest';
import { removeTechnicalFields } from '../src/EntityUtils.js';
import { TypeRef } from '../src/EntityTypes.js';
import type { ElementEntity } from '../src/EntityTypes.js';
import { clone } from '../src/util/clone.js';

const typeRef = new TypeRef('testapp', 'testentity');

function makeEntity(): ElementEntity {
  return {
    _id: 'test',
    _type: typeRef,
    _ownerGroup: null,
    _ownerEncSessionKey: null,
  };
}

describe('removeTechnicalFields', () => {
  it("doesn't change anything when there's nothing to remove", () => {
    const original = makeEntity();
    const copy = clone(original);
    removeTechnicalFields(copy);
    expect(copy).toEqual(original);
  });

  it('removes fields starting with _finalEncrypted directly on the entity', () => {
    const copy = clone({ ...makeEntity(), _finalEncryptedThing: [1, 2, 3] }) as ElementEntity;
    removeTechnicalFields(copy);
    expect(copy).toEqual({
      _id: 'test',
      _type: typeRef,
      _ownerGroup: null,
      _ownerEncSessionKey: null,
    });
  });

  it('removes _finalEncrypted fields nested inside aggregates', () => {
    const copy = clone({
      ...makeEntity(),
      nested: { test: 'yes', _finalEncryptedThing: [1, 2, 3] },
    }) as unknown as ElementEntity;
    removeTechnicalFields(copy);
    expect(copy).toEqual({
      _id: 'test',
      _type: typeRef,
      _ownerGroup: null,
      _ownerEncSessionKey: null,
      nested: { test: 'yes' },
    });
  });

  it('removes fields starting with _defaultEncrypted', () => {
    const copy = clone({
      ...makeEntity(),
      _defaultEncryptedSubject: 'cipher',
    }) as ElementEntity;
    removeTechnicalFields(copy);
    expect((copy as unknown as Record<string, unknown>)._defaultEncryptedSubject).toBeUndefined();
  });

  it('removes fields starting with _errors', () => {
    const copy = clone({
      ...makeEntity(),
      _errors: { subject: 'session-key-not-found' },
    }) as ElementEntity;
    removeTechnicalFields(copy);
    expect((copy as unknown as Record<string, unknown>)._errors).toBeUndefined();
  });

  it('does NOT remove fields whose name only CONTAINS one of the prefixes mid-string', () => {
    const copy = clone({
      ...makeEntity(),
      data_finalEncrypted: 'keep',
      my_errors_log: 'keep',
    }) as ElementEntity;
    removeTechnicalFields(copy);
    expect((copy as unknown as Record<string, unknown>).data_finalEncrypted).toBe('keep');
    expect((copy as unknown as Record<string, unknown>).my_errors_log).toBe('keep');
  });

  it('does NOT remove similarly-named fields like _errorMessage or _errorCode', () => {
    // Only the specific prefix `_errors` (with the trailing s) is technical.
    const copy = clone({
      ...makeEntity(),
      _errorMessage: 'keep me',
      _errorCode: 42,
    }) as ElementEntity;
    removeTechnicalFields(copy);
    expect((copy as unknown as Record<string, unknown>)._errorMessage).toBe('keep me');
    expect((copy as unknown as Record<string, unknown>)._errorCode).toBe(42);
  });

  it('recursively removes all three prefixes at multiple nesting levels', () => {
    const copy = clone({
      ...makeEntity(),
      _finalEncryptedTop: 'a',
      level1: {
        _defaultEncryptedMid: 'b',
        level2: {
          _errors: { x: 1 },
          keep: 'this',
        },
      },
    }) as unknown as ElementEntity;
    removeTechnicalFields(copy);
    expect(copy).toEqual({
      _id: 'test',
      _type: typeRef,
      _ownerGroup: null,
      _ownerEncSessionKey: null,
      level1: {
        level2: {
          keep: 'this',
        },
      },
    });
  });

  it('mutates the entity in place (does not return a new object)', () => {
    const copy = clone({
      ...makeEntity(),
      _finalEncryptedThing: 'x',
    }) as ElementEntity;
    const ret = removeTechnicalFields(copy);
    expect(ret).toBeUndefined();
    expect((copy as unknown as Record<string, unknown>)._finalEncryptedThing).toBeUndefined();
  });

  it('handles arrays of aggregates (recurses into objects inside arrays)', () => {
    const copy = clone({
      ...makeEntity(),
      attendees: [
        { name: 'a', _finalEncryptedThing: [1] },
        { name: 'b', _errors: { e: 1 } },
      ],
    }) as unknown as ElementEntity;
    removeTechnicalFields(copy);
    expect((copy as unknown as Record<string, unknown>).attendees).toEqual([
      { name: 'a' },
      { name: 'b' },
    ]);
  });
});
