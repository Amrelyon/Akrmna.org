import { AkrmnaPayConfig } from '../types/akrmna';

export const DEFAULT_AKRMNA_PAY_SDK_URL = 'https://akrmna.com/api/widget/sdk.js';
export const DEFAULT_AKRMNA_PAY_REST_BASE = 'https://akrmna.com';
export const DEFAULT_AKRMNA_PAY_AUTH_ENDPOINT = '/api/widget/pay';
export const DEFAULT_AKRMNA_PAY_CHECKOUT_PATH = '/?widgetCheckout=1';

export const DEFAULT_AKRMNA_PAY_CONFIG: AkrmnaPayConfig = {
  id: 'akrmna_pay',
  sdkScriptUrl: DEFAULT_AKRMNA_PAY_SDK_URL,
  restApiBaseUrl: DEFAULT_AKRMNA_PAY_REST_BASE,
  restVerifyEndpoint: DEFAULT_AKRMNA_PAY_AUTH_ENDPOINT,
  defaultSenderUin: 'AUTO',
  defaultReceiverUin: 'UIN-1',
  buttonLabel: 'Pay with Akrmna Pay',
  currencyLabel: 'Karam',
  updatedAt: '2026-12-18T00:00:00.000Z',
};

export function deriveRestBaseFromSdkUrl(sdkUrl: string): string {
  try {
    const parsed = new URL(sdkUrl.trim());
    return parsed.origin;
  } catch {
    return DEFAULT_AKRMNA_PAY_REST_BASE;
  }
}

export function buildAuthorizationEndpointUrl(
  config: Pick<AkrmnaPayConfig, 'sdkScriptUrl' | 'restApiBaseUrl' | 'restVerifyEndpoint'>
): string {
  const base = (
    config.restApiBaseUrl?.trim() ||
    deriveRestBaseFromSdkUrl(config.sdkScriptUrl || DEFAULT_AKRMNA_PAY_SDK_URL) ||
    DEFAULT_AKRMNA_PAY_REST_BASE
  ).replace(/\/$/, '');
  const rawEndpoint = (config.restVerifyEndpoint || DEFAULT_AKRMNA_PAY_AUTH_ENDPOINT).trim();
  if (/^https?:\/\//i.test(rawEndpoint)) {
    return rawEndpoint;
  }
  const normalizedPath = rawEndpoint.startsWith('/') ? rawEndpoint : `/${rawEndpoint}`;
  return `${base}${normalizedPath}`;
}

export function buildStandaloneCheckoutUrl(
  config: Pick<AkrmnaPayConfig, 'sdkScriptUrl' | 'restApiBaseUrl'>,
  opts?: { receiverUin?: string; amountKaram?: number; reference?: string }
): string {
  const base = (
    config.restApiBaseUrl?.trim() ||
    deriveRestBaseFromSdkUrl(config.sdkScriptUrl || DEFAULT_AKRMNA_PAY_SDK_URL) ||
    DEFAULT_AKRMNA_PAY_REST_BASE
  ).replace(/\/$/, '');

  try {
    const url = new URL(`${base}/`);
    url.searchParams.set('widgetCheckout', '1');
    if (opts?.receiverUin?.trim()) {
      url.searchParams.set('receiverUin', opts.receiverUin.trim());
    }
    if (typeof opts?.amountKaram === 'number' && Number.isFinite(opts.amountKaram)) {
      url.searchParams.set('amountKaram', String(opts.amountKaram));
    }
    if (opts?.reference) {
      url.searchParams.set('reference', opts.reference);
    }
    return url.toString();
  } catch {
    return `${DEFAULT_AKRMNA_PAY_REST_BASE}${DEFAULT_AKRMNA_PAY_CHECKOUT_PATH}`;
  }
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildAkrmnaPayCodeSnippet(
  config: Pick<AkrmnaPayConfig, 'sdkScriptUrl' | 'defaultReceiverUin'> & {
    defaultSenderUin?: string;
  },
  opts?: { receiverUin?: string; amountKaram?: number; reference?: string; containerId?: string }
): string {
  const sdkUrl = (config.sdkScriptUrl || DEFAULT_AKRMNA_PAY_SDK_URL).trim();
  const receiverUin = (opts?.receiverUin || config.defaultReceiverUin || 'UIN-1').trim();
  const amountKaram = opts?.amountKaram ?? 10;
  const reference = (opts?.reference ?? 'Higher Law Certificate ').replace(/'/g, "\\'");
  const containerId = (opts?.containerId || 'akrmna-pay-button').trim();

  return `<div id="${containerId}"></div>
<script src="${sdkUrl}"></script>
<script>
  const akPay = new AkrmnaBankWidget({
    receiverUin: '${receiverUin}',
    amountKaram: ${amountKaram},
    reference: '${reference}',
    onConfirmed: (res) => console.log('Confirmed Karam Tx:', res.confirmationId, res.senderUin),
    onCancel: () => console.log('Checkout closed')
  });
  akPay.renderButton('#${containerId}');
</script>`;
}

export function parseAkrmnaPayCodeSnippet(rawCode: string): {
  sdkScriptUrl?: string;
  defaultSenderUin?: string;
  defaultReceiverUin?: string;
  restApiBaseUrl?: string;
  amountKaram?: number;
  reference?: string;
} {
  const srcMatch = rawCode.match(/src=["']([^"']+)["']/i);
  const senderMatch = rawCode.match(/senderUin\s*:\s*["']([^"']+)["']/i);
  const receiverMatch = rawCode.match(/receiverUin\s*:\s*["']([^"']+)["']/i);
  const amountMatch = rawCode.match(/amountKaram\s*:\s*([0-9]+(?:\.[0-9]+)?)/i);
  const refMatch = rawCode.match(/reference\s*:\s*["']([^"']*)["']/i);

  const sdkScriptUrl = srcMatch?.[1]?.trim();
  const restApiBaseUrl = sdkScriptUrl ? deriveRestBaseFromSdkUrl(sdkScriptUrl) : undefined;
  const parsedAmount = amountMatch?.[1] ? Number(amountMatch[1]) : undefined;

  return {
    ...(sdkScriptUrl ? { sdkScriptUrl } : {}),
    ...(restApiBaseUrl ? { restApiBaseUrl } : {}),
    ...(senderMatch?.[1]?.trim() ? { defaultSenderUin: senderMatch[1].trim() } : {}),
    ...(receiverMatch?.[1]?.trim() ? { defaultReceiverUin: receiverMatch[1].trim() } : {}),
    ...(typeof parsedAmount === 'number' && Number.isFinite(parsedAmount)
      ? { amountKaram: parsedAmount }
      : {}),
    ...(refMatch ? { reference: refMatch[1] } : {}),
  };
}
