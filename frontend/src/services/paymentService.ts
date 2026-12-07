import { api } from '@/services/api';
import { API_ENDPOINTS } from '@/constants/apiEndpoints';
import type {
  Plan,
  CreateOrderResponse,
  VerifyPaymentRequest,
  ActiveSubscriptionResponse,
  WalletResponse,
  Subscription,
} from '@/types/payment.types';

declare global {
  interface Window {
    Razorpay?: new (options: unknown) => { open: () => void; on: (event: string, handler: unknown) => void };
  }
}

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
const PAYMENT_TIMEOUT_MS = 45_000;
let razorpayScriptPromise: Promise<boolean> | null = null;

/**
 * Dynamically loads Razorpay checkout.js script into the document body (deduplicated & timeout-guarded).
 */
export function loadRazorpayScript(): Promise<boolean> {
  if (window.Razorpay) {
    return Promise.resolve(true);
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise<boolean>((resolve) => {
    const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!ok) {
        razorpayScriptPromise = null;
      }
      resolve(ok);
    };

    const timer = window.setTimeout(() => finish(false), 12_000);
    script.onload = () => finish(Boolean(window.Razorpay));
    script.onerror = () => finish(false);
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export const paymentService = {
  async getPlans(): Promise<Plan[]> {
    const res = await api.get(API_ENDPOINTS.PAYMENT.PLANS);
    return res.data.data || [];
  },

  async getConfig(): Promise<{ keyId: string }> {
    const res = await api.get(API_ENDPOINTS.PAYMENT.CONFIG);
    return res.data.data;
  },

  async createOrder(planId: string, idempotencyKey?: string): Promise<CreateOrderResponse> {
    const res = await api.post(
      API_ENDPOINTS.PAYMENT.CREATE_ORDER,
      { planId, idempotencyKey },
      { timeout: PAYMENT_TIMEOUT_MS }
    );
    return res.data.data;
  },

  async verifyPayment(payload: VerifyPaymentRequest): Promise<{
    success: boolean;
    orderId: string;
    paymentId: string;
    status: string;
    subscription?: Subscription;
  }> {
    const res = await api.post(API_ENDPOINTS.PAYMENT.VERIFY, payload, {
      timeout: PAYMENT_TIMEOUT_MS,
    });
    return res.data.data;
  },

  async getActiveSubscription(): Promise<ActiveSubscriptionResponse> {
    const res = await api.get(API_ENDPOINTS.PAYMENT.ACTIVE_SUBSCRIPTION);
    return res.data.data;
  },

  async cancelSubscription(
    subscriptionId: string,
    cancellationReason?: string
  ): Promise<{
    subscription: Subscription;
    refundAmount: number;
    isFullRefund: boolean;
    refundStatus: string;
  }> {
    const res = await api.post(
      API_ENDPOINTS.PAYMENT.REFUND_SUBSCRIPTION(subscriptionId),
      { cancellationReason },
      { timeout: PAYMENT_TIMEOUT_MS }
    );
    return res.data.data;
  },

  async requestRefund(
    subscriptionId: string,
    reason?: string
  ): Promise<{
    subscription: Subscription;
    refundAmount: number;
    isFullRefund: boolean;
    refundStatus: string;
  }> {
    const res = await api.post(
      API_ENDPOINTS.PAYMENT.REFUND_SUBSCRIPTION(subscriptionId),
      { cancellationReason: reason },
      { timeout: PAYMENT_TIMEOUT_MS }
    );
    return res.data.data;
  },

  async retryRefund(subscriptionId: string): Promise<Subscription> {
    const res = await api.post(
      API_ENDPOINTS.PAYMENT.RETRY_REFUND(subscriptionId),
      undefined,
      { timeout: PAYMENT_TIMEOUT_MS }
    );
    return res.data.data;
  },

  async getWallet(limit = 20, skip = 0): Promise<WalletResponse> {
    const res = await api.get(`${API_ENDPOINTS.PAYMENT.WALLET}?limit=${limit}&skip=${skip}`);
    return res.data.data;
  },

  async payWithWallet(planId: string): Promise<Subscription> {
    const res = await api.post(
      API_ENDPOINTS.PAYMENT.PAY_WITH_WALLET,
      { planId },
      { timeout: PAYMENT_TIMEOUT_MS }
    );
    return res.data.data;
  },

  async createTopUpOrder(
    amountPaise: number,
    idempotencyKey?: string
  ): Promise<{
    orderId: string;
    amount: number;
    currency: string;
    keyId: string;
  }> {
    const res = await api.post(
      API_ENDPOINTS.PAYMENT.CREATE_TOPUP_ORDER,
      { amountPaise, idempotencyKey },
      { timeout: PAYMENT_TIMEOUT_MS }
    );
    return res.data.data;
  },
};
