import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("public guides offer web play without unapproved contacts, trackers or store listings", () => {
  for (const path of ["support", "privacy", "download"]) {
    const html = readFileSync("public/" + path + "/index.html", "utf8");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/privacy/"');
    expect(html).not.toMatch(/mailto:|@|apps\.apple|play\.google|<script|#join=|#party=/);
  }
});
