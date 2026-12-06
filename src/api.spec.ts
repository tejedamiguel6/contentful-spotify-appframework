import { afterEach, describe, expect, it, vi } from "vitest";
import type { BaseAppSDK } from "@contentful/app-sdk";
import { apiFetch, setApiSdk } from "./api";

const signature = {
  "x-contentful-signature": "sig",
  "x-contentful-signed-headers": "x-contentful-space-id,x-contentful-timestamp",
  "x-contentful-timestamp": "1",
  "x-contentful-space-id": "space1",
  "x-contentful-environment-id": "master",
  "x-contentful-user-id": "user1",
};

function fakeSdk(create: ReturnType<typeof vi.fn>) {
  return {
    ids: { app: "app1", space: "space1", environment: "master" },
    cma: { appSignedRequest: { create } },
  } as unknown as BaseAppSDK;
}

function mockFetch() {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ ok: true }), { status: 200 })
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("apiFetch", () => {
  it("signs the exact path and sends the signature headers", async () => {
    const create = vi.fn().mockResolvedValue({ additionalHeaders: signature });
    setApiSdk(fakeSdk(create));
    const fetchMock = mockFetch();

    await apiFetch("/api/contentful/artist-stats?name=Boy%20Harsher");

    expect(create).toHaveBeenCalledWith(
      { appDefinitionId: "app1", spaceId: "space1", environmentId: "master" },
      { method: "GET", path: "/api/contentful/artist-stats?name=Boy%20Harsher" }
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:3000/api/contentful/artist-stats?name=Boy%20Harsher");
    expect(init.headers).toEqual(signature);
    expect(init.credentials).toBeUndefined();
  });

  it("sends the request unsigned when signing fails", async () => {
    const create = vi.fn().mockRejectedValue(new Error("no signing secret"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    setApiSdk(fakeSdk(create));
    const fetchMock = mockFetch();

    await apiFetch("/api/contentful/db/all-genres");

    expect(fetchMock.mock.calls[0][1].headers).toEqual({});
  });

  it("surfaces the server's error message", async () => {
    setApiSdk(fakeSdk(vi.fn().mockResolvedValue({ additionalHeaders: signature })));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }))
    );

    await expect(apiFetch("/api/contentful/profile")).rejects.toThrow("Unauthorized");
  });
});
