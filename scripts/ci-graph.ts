import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

interface WorkspaceNode {
  readonly name: string;
  readonly dir: string;
  readonly deps: readonly string[];
}

export interface WorkspaceGraph {
  readonly byDir: ReadonlyMap<string, WorkspaceNode>;
  readonly byName: ReadonlyMap<string, WorkspaceNode>;
  readonly reverse: ReadonlyMap<string, readonly string[]>;
}

export const ROOT = resolve(import.meta.dirname, "..");

const WORKSPACE_PARENTS = ["apps", "apps-games", "packages", "plugins/expo"];

export function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort();
}

export function matchesAny(paths: readonly string[], prefixes: readonly string[]): boolean {
  return paths.some((p) =>
    prefixes.some((prefix) =>
      prefix.endsWith("/") ? p.startsWith(prefix) : p === prefix || p.startsWith(`${prefix}/`),
    ),
  );
}

export function buildWorkspaceGraph(root = ROOT): WorkspaceGraph {
  const nodes: WorkspaceNode[] = [];
  for (const parent of WORKSPACE_PARENTS) {
    const absParent = join(root, parent);
    if (!existsSync(absParent)) continue;
    for (const entry of readdirSync(absParent, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = `${parent}/${entry.name}`;
      const pkgPath = join(root, dir, "package.json");
      if (!existsSync(pkgPath)) continue;
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
        name?: string;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        peerDependencies?: Record<string, string>;
      };
      if (!pkg.name) continue;
      const deps = uniqueSorted([
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
        ...Object.keys(pkg.peerDependencies ?? {}),
      ]);
      nodes.push({ name: pkg.name, dir, deps });
    }
  }
  const byDir = new Map<string, WorkspaceNode>();
  const byName = new Map<string, WorkspaceNode>();
  for (const node of nodes) {
    byDir.set(node.dir, node);
    byName.set(node.name, node);
  }
  const reverse = new Map<string, string[]>();
  for (const node of nodes) {
    for (const dep of node.deps) {
      if (!byName.has(dep)) continue;
      const list = reverse.get(dep) ?? [];
      list.push(node.name);
      reverse.set(dep, uniqueSorted(list));
    }
  }
  return { byDir, byName, reverse };
}

export function affectedWorkspaces(changed: readonly string[], graph: WorkspaceGraph): Set<string> {
  const affected = new Set<string>();
  const queue: string[] = [];
  for (const file of changed) {
    for (const [dir, node] of graph.byDir) {
      if (file === dir || file.startsWith(`${dir}/`)) {
        if (!affected.has(node.name)) {
          affected.add(node.name);
          queue.push(node.name);
        }
      }
    }
  }
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;
    for (const dependent of graph.reverse.get(current) ?? []) {
      if (!affected.has(dependent)) {
        affected.add(dependent);
        queue.push(dependent);
      }
    }
  }
  return affected;
}

export function readChangedFiles(base: string): { files: string[]; fallback: boolean } {
  if (!base || /^0+$/.test(base)) return { files: [], fallback: true };
  try {
    const out = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return {
      files: uniqueSorted(out.split(/\r?\n/).filter((line) => line.length > 0)),
      fallback: false,
    };
  } catch {
    return { files: [], fallback: true };
  }
}
