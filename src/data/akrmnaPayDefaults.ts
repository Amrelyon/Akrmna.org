import { AkrmnaPayConfig } from '../types/akrmna';

export const DEFAULT_AKRMNA_PAY_SDK_URL =
  'https://ais-dev-3vhhj77riefuvjfbcpxjvz-670011920843.europe-west2.run.app/api/widget/sdk.js';

export const DEFAULT_AKRMNA_PAY_REST_BASE =
  'https://ais-dev-3vhhj77riefuvjfbcpxjvz-670011920843.europe-west2.run.app';

export const DEFAULT_AKRMNA_PAY_CONFIG: AkrmnaPayConfig = {
  id: 'akrmna_pay',
  sdkScriptUrl: DEFAULT_AKRMNA_PAY_SDK_URL,
  restApiBaseUrl: DEFAULT_AKRMNA_PAY_REST_BASE,
  restVerifyEndpoint: '/api/widget/transactions',
  defaultSenderUin: 'GUEST',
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

export function buildAkrmnaPayCodeSnippet(
  config: Pick<AkrmnaPayConfig, 'sdkScriptUrl' | 'defaultSenderUin' | 'defaultReceiverUin'>,
  opts?: { receiverUin?: string; amountKaram?: number; reference?: string }
): string {
  const sdkUrl = (config.sdkScriptUrl || DEFAULT_AKRMNA_PAY_SDK_URL).trim();
  const senderUin = (config.defaultSenderUin || 'GUEST').trim();
  const receiverUin = (opts?.receiverUin || config.defaultReceiverUin || 'UIN-1').trim();
  const amountKaram = opts?.amountKaram ?? 12;
  const reference = opts?.reference || 'Akrmna Certification Examination';

  return `<script src="${sdkUrl}"></script>
<script>
  const akPay = new AkrmnaBankWidget({
    senderUin: '${senderUin}',
    onConfirmed: (res) => console.log('Confirmed Karam Tx:', res.confirmationId)
  });
  akPay.pay({ receiverUin: '${receiverUin}', amountKaram: ${amountKaram}, reference: '${reference}' });
</script>`;
}

export function parseAkrmnaPayCodeSnippet(rawCode: string): {
  sdkScriptUrl?: string;
  defaultSenderUin?: string;
  defaultReceiverUin?: string;
  restApiBaseUrl?: string;
} {
  const srcMatch = rawCode.match(/src=["']([^"']+)["']/i);
  const senderMatch = rawCode.match(/senderUin\s*:\s*["']([^"']+)["']/i);
  const receiverMatch = rawCode.match(/receiverUin\s*:\s*["']([^"']+)["']/i);

  const sdkScriptUrl = srcMatch?.[1]?.trim();
  const restApiBaseUrl = sdkScriptUrl ? deriveRestBaseFromSdkUrl(sdkScriptUrl) : undefined;

  return {
    ...(sdkScriptUrl ? { sdkScriptUrl } : {}),
    ...(restApiBaseUrl ? { restApiBaseUrl } : {}),
    ...(senderMatch?.[1]?.trim() ? { defaultSenderUin: senderMatch[1].trim() } : {}),
    ...(receiverMatch?.[1]?.trim() ? { defaultReceiverUin: receiverMatch[1].trim() } : {}),
  };
}
