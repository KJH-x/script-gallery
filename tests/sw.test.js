import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ORIGIN = "https://script.example";
const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

function requestKey(request) {
  return typeof request === "string" ? new URL(request, ORIGIN).href : request.url;
}

function createHarness() {
  const listeners = new Map();
  const stores = new Map();
  const deleted = [];

  function open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const values = stores.get(name);
    return Promise.resolve({
      async addAll(paths) {
        for (const path of paths) {
          values.set(new URL(path, ORIGIN).href, new Response(`precache:${path}`));
        }
      },
      async match(request) {
        return values.get(requestKey(request));
      },
      async put(request, response) {
        values.set(requestKey(request), response);
      },
    });
  }

  const caches = {
    open: vi.fn(open),
    keys: vi.fn(async () => [...stores.keys()]),
    delete: vi.fn(async (name) => {
      deleted.push(name);
      return stores.delete(name);
    }),
  };
  const fetch = vi.fn(async () => new Response("network"));
  const self = {
    location: { origin: ORIGIN },
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };

  vm.runInNewContext(source, {
    self,
    caches,
    fetch,
    URL,
    Request,
    Response,
    Set,
    Promise,
  });

  function eventFor(request) {
    const waits = [];
    let responsePromise;
    return {
      request,
      waits,
      waitUntil(promise) {
        waits.push(Promise.resolve(promise));
      },
      respondWith(promise) {
        responsePromise = Promise.resolve(promise);
      },
      response() {
        return responsePromise;
      },
    };
  }

  return { listeners, stores, deleted, caches, fetch, self, eventFor };
}

let harness;

beforeEach(() => {
  harness = createHarness();
});

describe("service worker lifecycle", () => {
  it("pre-caches storage code and awaits skipWaiting", async () => {
    const event = harness.eventFor();
    harness.listeners.get("install")(event);
    await Promise.all(event.waits);
    const staticStore = harness.stores.get("script-gallery-static-v20260804");
    expect(staticStore.has(`${ORIGIN}/assets/storage.js`)).toBe(true);
    expect(harness.self.skipWaiting).toHaveBeenCalledOnce();
  });

  it("keeps installing when one optional precache request fails", async () => {
    harness.fetch.mockImplementation(async (request) => {
      if (request.url.endsWith("/manifest.json")) throw new Error("missing manifest");
      return new Response(`network:${request.url}`);
    });

    const event = harness.eventFor();
    harness.listeners.get("install")(event);
    await expect(Promise.all(event.waits)).resolves.toBeDefined();

    const staticStore = harness.stores.get("script-gallery-static-v20260804");
    expect(staticStore.has(`${ORIGIN}/assets/storage.js`)).toBe(true);
    expect(staticStore.has(`${ORIGIN}/manifest.json`)).toBe(false);
    expect(harness.self.skipWaiting).toHaveBeenCalledOnce();
  });

  it("keeps the previous worker when a required shell asset fails", async () => {
    harness.fetch.mockImplementation(async (request) => {
      if (request.url.endsWith("/assets/app.js")) throw new Error("missing application code");
      return new Response(`network:${request.url}`);
    });

    const event = harness.eventFor();
    harness.listeners.get("install")(event);
    await expect(Promise.all(event.waits)).rejects.toThrow("required application shell");
    expect(harness.self.skipWaiting).not.toHaveBeenCalled();
  });

  it("deletes only stale caches owned by this app and awaits claim", async () => {
    harness.stores.set("script-gallery-static-v20260512", new Map());
    harness.stores.set("another-app-cache", new Map());
    const event = harness.eventFor();
    harness.listeners.get("activate")(event);
    await Promise.all(event.waits);
    expect(harness.deleted).toEqual(["script-gallery-static-v20260512"]);
    expect(harness.self.clients.claim).toHaveBeenCalledOnce();
  });
});

describe("service worker fetch policy", () => {
  it("loads the script index from network and updates its offline copy", async () => {
    harness.fetch.mockResolvedValueOnce(new Response("fresh-index"));
    const request = new Request(`${ORIGIN}/scripts/index.json`);
    const event = harness.eventFor(request);
    harness.listeners.get("fetch")(event);
    expect(await (await event.response()).text()).toBe("fresh-index");
    await Promise.all(event.waits);
    const stored = harness.stores.get("script-gallery-static-v20260804").get(request.url);
    expect(await stored.text()).toBe("fresh-index");
  });

  it("falls back to the cached index when offline", async () => {
    harness.fetch.mockRejectedValueOnce(new Error("offline"));
    const request = new Request(`${ORIGIN}/scripts/index.json`);
    harness.stores.set("script-gallery-static-v20260804", new Map([
      [request.url, new Response("cached-index")],
    ]));
    const event = harness.eventFor(request);
    harness.listeners.get("fetch")(event);
    expect(await (await event.response()).text()).toBe("cached-index");
    await Promise.all(event.waits);
  });

  it("serves a filtered root URL from the canonical cached shell offline", async () => {
    harness.fetch.mockRejectedValueOnce(new Error("offline"));
    harness.stores.set("script-gallery-static-v20260804", new Map([
      [`${ORIGIN}/`, new Response("cached-shell")],
    ]));
    const event = harness.eventFor(new Request(`${ORIGIN}/?q=csv`));
    harness.listeners.get("fetch")(event);
    expect(await (await event.response()).text()).toBe("cached-shell");
    await expect(Promise.all(event.waits)).resolves.toBeDefined();
  });

  it("does not classify suffix-only asset paths as static assets", async () => {
    const request = new Request(`${ORIGIN}/nested/assets/app.js`);
    const event = harness.eventFor(request);
    harness.listeners.get("fetch")(event);
    await event.response();
    await Promise.all(event.waits);
    expect(harness.caches.open).toHaveBeenCalledWith("script-gallery-runtime-v20260804");
  });
});
