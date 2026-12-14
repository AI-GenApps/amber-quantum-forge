# Design tokens

The SwiftUI starter's light and dark palettes live in `scripts/codegen/registry.ts`. Each palette defines background, surface, text, secondary text, border and primary colors.

Edit the registry, then run `bun run scripts/codegen-swift.ts` from the repository root. Inspect the diff in `apps-native/ios-app/Starter/Generated/DesignTokens.swift`. The same command regenerates configuration keys and analytics events from the codegen registry.

For browser games, inspect the [shared kit](../gaming/web-games-kit.md) and each game's own styles and artwork. Swift code generation does not update those clients.
