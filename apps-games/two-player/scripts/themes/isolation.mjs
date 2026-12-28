import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";

const files = readdirSync("dist/assets");
assert(files.some((name) => name.startsWith("index-")));
for (const name of files) {
  assert(
    !/^(?:cover-|p[12]-).*\.svg$|^(?:lilita-one|young-serif|bungee|fredoka|chakra-petch|dm-sans)-.*\.woff2$/.test(
      name,
    ),
    "Preview file in production " + name,
  );
  if (/\.(css|js)$/.test(name))
    assert(
      !/data-duo-theme|Couldn’t load your look/.test(readFileSync("dist/assets/" + name, "utf8")),
      "Preview UI in production " + name,
    );
}
