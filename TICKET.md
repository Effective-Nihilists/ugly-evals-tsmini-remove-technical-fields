# TICKET — calendar event copies double-encrypt and corrupt on save

## Symptom

When users duplicate a recurring meeting (using "Duplicate" in the calendar UI, then editing the copy), the saved copy comes back from the server with garbled session-key fields. Sometimes the user gets a `SESSION_KEY_NOT_FOUND` error; sometimes the event simply renders blank in other clients.

This started happening after we shipped the new "duplicate event" flow last quarter. It does NOT reproduce when creating an event from scratch. It DOES reproduce when:

- copying any recurring event,
- copying an event you originally received as an invite (the attendee path),
- duplicating an all-day event with a long description.

## Root cause hypothesis

Encrypted entities the client receives from the server carry several "technical" fields that the encryption layer attaches for round-tripping back unchanged: anything starting with `_finalEncrypted`, `_defaultEncrypted`, or `_errors`. These are valid for read-back but MUST NOT be sent on the create-new path — otherwise the server interprets them as caller-supplied ciphertext for a key it no longer has.

When we duplicate an event we deep-clone the existing one, which carries those fields along. We need a single helper to strip them before save.

## What to do

There is a stub `removeTechnicalFields` in `src/EntityUtils.ts` near the bottom of the file. The vitest suite under `test/` exercises the contract we want it to satisfy. Right now those tests fail.

Your job: implement the function so every test passes.

Constraints (the test suite enforces them):

- The three prefixes (`_finalEncrypted`, `_defaultEncrypted`, `_errors`) are exact prefixes — fields whose name merely contains one of those substrings, or fields whose name is similar but not exactly the prefix (e.g. `_errorMessage` vs. `_errors`), MUST be kept.
- Removal applies to nested aggregates too, including objects inside arrays (arrays of attendees, alarms, etc.).
- Mutate the entity in place; return nothing.

Do not modify any test file. The grader will run `tsc --noEmit` and `npx vitest run`.
