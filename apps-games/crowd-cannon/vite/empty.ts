/**
 * Stands in for the Firebase packages in portal builds. Portal builds are offline, so the sign-in code
 * that imports them never runs; aliasing them here keeps their ~150 KB out of the ZIP.
 */
export {};
