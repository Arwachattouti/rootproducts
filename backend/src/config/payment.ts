const PAYMEE_HOSTS = {
  sandbox: 'https://sandbox.paymee.tn/api/v2',
  production: 'https://app.paymee.tn/api/v2',
} as const;

export type PaymeeMode = keyof typeof PAYMEE_HOSTS;

export interface PaymeeConfig {
  token: string;
  baseUrl: string;
  mode: PaymeeMode;
  vendorId: number;
  frontendUrl: string;
  publicApiUrl: string;
}

export const getPaymeeConfig = (): PaymeeConfig | null => {
  const { PAYMEE_API_TOKEN, PAYMEE_BASE_URL, PAYMEE_MODE, PAYMEE_VENDOR_ID } = process.env;
  const mode = PAYMEE_MODE as PaymeeMode;
  const expectedUrl = PAYMEE_HOSTS[mode];
  const vendorId = Number(PAYMEE_VENDOR_ID);
  const frontendUrl = process.env.FRONTEND_URL;
  const publicApiUrl = process.env.API_PUBLIC_URL;

  if (
    !PAYMEE_API_TOKEN ||
    !expectedUrl ||
    PAYMEE_BASE_URL !== expectedUrl ||
    !Number.isInteger(vendorId) ||
    vendorId <= 0 ||
    !frontendUrl ||
    !publicApiUrl
  ) {
    return null;
  }

  return {
    token: PAYMEE_API_TOKEN,
    baseUrl: expectedUrl,
    mode,
    vendorId,
    frontendUrl: frontendUrl.replace(/\/$/, ''),
    publicApiUrl: publicApiUrl.replace(/\/$/, ''),
  };
};

export const assertProductionPaymentConfig = (): void => {
  if (process.env.NODE_ENV === 'production' && !getPaymeeConfig()) {
    throw new Error(
      'Configuration de paiement Paymee incomplète ou incohérente. Vérifiez PAYMEE_API_TOKEN, PAYMEE_BASE_URL, PAYMEE_MODE, PAYMEE_VENDOR_ID, FRONTEND_URL et API_PUBLIC_URL.'
    );
  }
};
