export type PaymentStatus = "pending" | "succeeded" | "failed" | "cancelled" | "refunded";

export type NormalizedPaymentEvent = {
  provider: string;
  eventId: string;
  eventType: string;
  paymentReference: string;
  status: PaymentStatus;
  amountMinor: number;
  currency: string;
  occurredAt: string | null;
  raw: unknown;
};

export type CreatePaymentInput = {
  reference: string;
  amountMinor: number;
  currency: string;
  description: string;
  customerEmail?: string;
  returnUrl: string;
};

export type CreatePaymentResult = {
  providerReference: string;
  checkoutUrl: string;
  expiresAt: string | null;
};

export type PaymentWebhookContext = {
  headers: Headers;
  rawBody: string;
};

export interface PaymentProvider {
  /** Stable lowercase identifier, e.g. "viazipay". */
  readonly id: string;
  /** Human-readable provider label for GENOS administration. */
  readonly displayName: string;
  /** Start a payment on the provider's server API. Never call this from the browser. */
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  /** Verify the provider-specific signature against the unmodified request body. */
  verifyWebhook(context: PaymentWebhookContext): Promise<boolean>;
  /** Parse only verified provider payloads into GENOS's normalized event shape. */
  parseWebhook(rawBody: string): NormalizedPaymentEvent;
  /**
   * Persist the event and apply fulfillment atomically/idempotently.
   * Must validate reference, amount and currency against the pending GENOS order.
   * Must not grant benefits from browser redirects or unverified payloads.
   */
  processVerifiedEvent(event: NormalizedPaymentEvent): Promise<{ duplicate: boolean }>;
}
