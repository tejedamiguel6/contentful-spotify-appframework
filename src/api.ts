import type { BaseAppSDK } from "@contentful/app-sdk";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

// The website only answers requests that Contentful has signed for this app
// (with the app definition's signing secret), so every call goes through
// sdk.cma.appSignedRequest first. App.tsx hands us the SDK once at startup.
let appSdk: BaseAppSDK | null = null;

export function setApiSdk(sdk: BaseAppSDK) {
  appSdk = sdk;
}

async function signedHeaders(path: string): Promise<Record<string, string>> {
  const sdk = appSdk;
  if (!sdk?.ids.app) return {};

  try {
    const signed = await sdk.cma.appSignedRequest.create(
      {
        appDefinitionId: sdk.ids.app,
        spaceId: sdk.ids.space,
        environmentId: sdk.ids.environment,
      },
      { method: "GET", path }
    );
    return signed.additionalHeaders;
  } catch (err) {
    // Usually: no signing secret on the app definition yet. The website
    // accepts unsigned requests only in local development (`next dev`).
    console.warn("Couldn't sign the request; sending it unsigned", err);
    return {};
  }
}

export async function apiFetch<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: await signedHeaders(path),
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (body?.error) {
        message = body.error;
      }
    } catch {
      // non-JSON error body; fall back to the status message
    }
    throw new Error(message);
  }

  return response.json();
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
