import type { PaymentProvider } from "./types";

const providers = new Map<string, PaymentProvider>();

const PROVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{1,39}$/;

export function registerPaymentProvider(provider: PaymentProvider): void {
  if (!PROVIDER_ID_PATTERN.test(provider.id)) {
    throw new Error("Invalid payment provider id.");
  }
  if (providers.has(provider.id)) {
    throw new Error(`Payment provider already registered: ${provider.id}`);
  }
  providers.set(provider.id, provider);
}

export function getPaymentProvider(providerId: string): PaymentProvider | undefined {
  return providers.get(providerId);
}

export function listPaymentProviders(): Array<{ id: string; displayName: string }> {
  return [...providers.values()].map(({ id, displayName }) => ({ id, displayName }));
}
