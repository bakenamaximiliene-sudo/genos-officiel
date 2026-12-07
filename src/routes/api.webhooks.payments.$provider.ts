import { createFileRoute } from "@tanstack/react-router";
import { receivePaymentWebhook } from "@/lib/payments/webhook.server";

export const Route = createFileRoute("/api/webhooks/payments/$provider")({
  server: {
    handlers: {
      POST: async ({ request, params }) => receivePaymentWebhook(params.provider, request),
    },
  },
});
