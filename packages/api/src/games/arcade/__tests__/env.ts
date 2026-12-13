// Imported first by the test files that load `lib/jwt` (which reads the secret at import time), so
// they also run under plain `bun test`, where vitest's setup file does not apply.
process.env.API_JWT_SECRET ??= "test-secret-that-is-at-least-32-chars-long-for-test";
