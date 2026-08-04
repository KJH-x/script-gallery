import { describe, expect, it } from "vitest";
import {
  readStoredString,
  readStoredStringSet,
  writeStoredJson,
  writeStoredString,
} from "../public/assets/storage.js";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    value(key) {
      return values.get(key);
    },
  };
}

describe("storage helpers", () => {
  it("returns an empty set for malformed or non-array favorites", () => {
    expect([...readStoredStringSet("favorites", createStorage({ favorites: "not-json" }))]).toEqual([]);
    expect([...readStoredStringSet("favorites", createStorage({ favorites: '{"id":true}' }))]).toEqual([]);
    expect([...readStoredStringSet("favorites", createStorage({ favorites: '["one", 2]' }))]).toEqual([]);
  });

  it("deduplicates valid stored string arrays", () => {
    expect([...readStoredStringSet("favorites", createStorage({ favorites: '["one","one","two"]' }))])
      .toEqual(["one", "two"]);
  });

  it("falls back for invalid enumerated strings and storage errors", () => {
    const storage = createStorage({ theme: "invalid" });
    expect(readStoredString("theme", "system", ["system", "light", "dark"], storage)).toBe("system");
    const throwing = { getItem() { throw new Error("denied"); } };
    expect(readStoredString("theme", "system", null, throwing)).toBe("system");
    expect([...readStoredStringSet("favorites", throwing)]).toEqual([]);
  });

  it("reports failed writes without throwing", () => {
    const storage = createStorage();
    expect(writeStoredString("theme", "dark", storage)).toBe(true);
    expect(writeStoredJson("favorites", ["one"], storage)).toBe(true);
    expect(storage.value("theme")).toBe("dark");
    expect(storage.value("favorites")).toBe('["one"]');

    const throwing = { setItem() { throw new Error("denied"); } };
    expect(writeStoredString("theme", "dark", throwing)).toBe(false);
    expect(writeStoredJson("favorites", ["one"], throwing)).toBe(false);
  });
});
