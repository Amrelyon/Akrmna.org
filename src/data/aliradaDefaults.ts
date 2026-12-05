import { AliradaPlatformConfig } from '../types/akrmna';

export const DEFAULT_ALIRADA_CONFIG: AliradaPlatformConfig = {
  id: 'alirada',
  sdkScriptUrl: 'https://alirada.com/c2p-sdk.js',
  widgetCode: 'GPW-XD49-5377',
  dataGwp:
    'eyJ3aWRnZXRfY29kZSI6IkdQVy1YRDQ5LTUzNzciLCJvd25lcl91aWQiOiJVSUQtMSIsInRpdGxlIjoiQWtybW5hIENlcnRpZmljYXRpb24gRmVlIGJ5IEFsaXJhZGEgUGF5ICB0byB0aGUgTGVhZGVyICBvZiB0aGUgdGVzdCIsImRlc2NyaXB0aW9uIjoiUHVibGljIHBsYXRmb3JtIHdpZGdldDogc2lnbiBpbiB3aXRoIEFsaXJhZGEsIGVudGVyIHlvdXIgVUlEIGFuZCB0aGUgVGFyZ2V0IFVJRCB5b3UgYXJlIHBheWluZywgYW5kIGNvbXBsZXRlIGFueSBlbmFibGVkIHNlcnZpY2UuIiwiZW5hYmxlZF9zZXJ2aWNlcyI6WyJwMnBfdHJhbnNmZXIiXSwiYWxsb3dlZF9wbGF0Zm9ybV91cmxzIjpbImh0dHBzOi8vYWtybW5hLm9yZyJdLCJzZXJ2aWNlX3BsYXRmb3JtX21hcCI6e30sInRhcmdldF9sb2NrX21vZGUiOiJmbGV4aWJsZSIsInRyaWdnZXJfdHlwZSI6Ik5vbmUiLCJyZXF1aXJlZF9jbGllbnRfZmllbGRzIjpbXX0',
  ownerUid: 'UID-1',
  buttonLabel: 'Quick Pay with Alirada',
  autoRedirect: true,
  customRedirectUrl: '',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

export function decodeAliradaDataGwp(token: string): Record<string, unknown> | null {
  try {
    const clean = token.trim().replace(/-/g, '+').replace(/_/g, '/');
    const padded = clean.padEnd(clean.length + ((4 - (clean.length % 4)) % 4), '=');
    const json = atob(padded);
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
