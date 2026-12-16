import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { flag } from "./toolchain";

/**
 * Writes `metadata.txt` next to the APKs and App Bundles (`.aab`) of the manual "Game APK" workflow
 * (.github/workflows/game-apk.yml): commit, run, the package id and version of each APK (read with
 * aapt2 when it is available) and the size and SHA-256 of every APK and AAB. An AAB has no `aapt2`
 * badging, so only its size and hash are listed. Nothing here touches the repository.
 */

interface ApkBadging {
  readonly packageName: string;
  readonly versionCode: string;
  readonly versionName: string;
}

/** Parses the `package:` line of `aapt2 dump badging`; "unknown" for anything it cannot read. */
export function parseBadging(output: string): ApkBadging {
  const line = output.split("\n").find((entry) => entry.startsWith("package:")) ?? "";
  const read = (key: string): string => new RegExp(`${key}='([^']*)'`).exec(line)?.[1] || "unknown";
  return {
    packageName: read("name"),
    versionCode: read("versionCode"),
    versionName: read("versionName"),
  };
}

function badgingOf(aapt2: string | undefined, apk: string): ApkBadging {
  if (!aapt2) return parseBadging("");
  const result = spawnSync(aapt2, ["dump", "badging", apk], { encoding: "utf8" });
  return parseBadging(result.status === 0 ? result.stdout : "");
}

/** The files the metadata covers: every APK and App Bundle, sorted. */
export const artifactNames = (names: readonly string[]): string[] =>
  names.filter((name) => name.endsWith(".apk") || name.endsWith(".aab")).sort();

/** The metadata lines of one artifact; `badging` is null for an App Bundle (nothing to read it with). */
export function describeArtifact(
  name: string,
  bytes: Uint8Array,
  badging: ApkBadging | null,
): string[] {
  const kind = name.endsWith(".aab") ? "aab" : "apk";
  return [
    `${kind}: ${name}`,
    ...(badging
      ? [
          `  package: ${badging.packageName}`,
          `  versionName: ${badging.versionName}`,
          `  versionCode: ${badging.versionCode}`,
        ]
      : []),
    `  size_bytes: ${bytes.byteLength}`,
    `  sha256: ${createHash("sha256").update(bytes).digest("hex")}`,
  ];
}

if (import.meta.main) {
  const directory = flag(process.argv.slice(2), "--dir");
  if (!directory) throw new Error("--dir is required");
  const buildTools = flag(process.argv.slice(2), "--build-tools");
  const aapt2 = buildTools ? join(buildTools, "aapt2") : undefined;
  const artifacts = artifactNames(readdirSync(directory));
  if (!artifacts.some((name) => name.endsWith(".apk"))) {
    throw new Error(`No APK found in ${directory}`);
  }
  const header = [
    `game: ${flag(process.argv.slice(2), "--game") ?? "unknown"}`,
    `variant: ${flag(process.argv.slice(2), "--variant") ?? "unknown"}`,
    `commit: ${flag(process.argv.slice(2), "--sha") ?? "unknown"}`,
    `run: ${flag(process.argv.slice(2), "--run-url") ?? "unknown"}`,
    `built_at_utc: ${new Date().toISOString()}`,
    "",
  ];
  const body = artifacts.flatMap((name) => {
    const path = join(directory, name);
    return describeArtifact(
      name,
      readFileSync(path),
      name.endsWith(".aab") ? null : badgingOf(aapt2, path),
    );
  });
  writeFileSync(join(directory, "metadata.txt"), `${[...header, ...body].join("\n")}\n`);
}
