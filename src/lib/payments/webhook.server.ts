import { getPaymentProvider } from "./registry.server";

const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;

export async function receivePaymentWebhook(
  providerId: string,
  request: Request,
): Promise<Response> {
  const provider = getPaymentProvider(providerId);
  if (!provider) {
    return Response.json({ error: "Payment provider is not configured." }, { status: 404 });
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_WEBHOOK_BODY_BYTES) {
    return Response.json({ error: "Webhook payload too large." }, { status: 413 });
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_WEBHOOK_BODY_BYTES) {
    return Response.json({ error: "Webhook payload too large." }, { status: 413 });
  }

  let signatureValid = false;
  try {
    signatureValid = await provider.verifyWebhook({ headers: request.headers, rawBody });
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) {
    return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event;
  try {
    event = provider.parseWebhook(rawBody);
    if (event.provider !== provider.id || !event.eventId || !event.paymentReference) {
      return Response.json({ error: "Invalid webhook event." }, { status: 400 });
    }
    if (!Number.isSafeInteger(event.amountMinor) || event.amountMinor <= 0) {
      return Response.json({ error: "Invalid payment amount." }, { status: 400 });
    }
    if (!/^[A-Z]{3}$/.test(event.currency)) {
      return Response.json({ error: "Invalid payment currency." }, { status: 400 });
    }
  } catch {
    return Response.json({ error: "Unable to parse webhook event." }, { status: 400 });
  }

  try {
    const result = await provider.processVerifiedEvent(event);
    return Response.json({ received: true, duplicate: result.duplicate }, { status: 200 });
  } catch {
    // Return a retryable response. Provider secrets and payload details are never logged.
    return Response.json({ error: "Webhook processing temporarily unavailable." }, { status: 503 });
  }
}
