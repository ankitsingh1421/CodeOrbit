# JavaScript/TypeScript Dependency Assessment

- Tool: npm-check-updates 19.6.3
- Generated: 2026-12-02 UTC
- Package file: `/Users/singh/Desktop/codeorbit/package.json`
- Scope: root package manifest

Checking /Users/singh/Desktop/codeorbit/package.json

Minor   Backwards-compatible features
 @typescript-eslint/eslint-plugin  ^8.18.1  →  ^8.74.0
 @typescript-eslint/parser         ^8.18.1  →  ^8.74.0
 prettier                           ^3.4.2  →  ^3.10.1
 rimraf                             ^6.0.1  →   ^6.1.4

Major   Potentially breaking API changes
 @types/node             ^22.10.2  →  ^26.6.11
 eslint                   ^9.17.0  →  ^10.16.0
 eslint-config-prettier    ^9.1.0  →   ^10.1.9
 typescript                ^5.7.2  →    ^7.0.2
 vitest                    ^2.1.8  →    ^5.1.2

Run npx npm-check-updates --format group --packageFile package.json -u to upgrade package.json
