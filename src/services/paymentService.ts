import {
  SecurePaymentOrder,
  CreateOrderRequest,
  CreateOrderResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
  PaymentOrderStatus,
  AdminPaymentMetrics,
  PaymentTransactionRecord,
  WebhookEventRecord,
  RazorpayGatewayConfig,
  RazorpayCheckoutOptions,
  RazorpayAndroidPayload,
  MasterAdminPaymentConfig,
} from '../types/paymentTypes';
import { adminAuthService } from './adminAuthService';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

export class PaymentService {
  private static cachedConfig: RazorpayGatewayConfig | null = null;

  /**
   * Loads the official Razorpay Checkout JavaScript SDK asynchronously
   */
  public static async loadRazorpayScript(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if (window.Razorpay) return true;

    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => {
        resolve(true);
      };
      script.onerror = () => {
        console.warn('Failed to load external Razorpay checkout.js script. Falling back to internal interactive checkout UI.');
        resolve(false);
      };
      document.body.appendChild(script);
    });
  }

  /**
   * Fetches public Razorpay Gateway configuration (Key ID, environment, test/live status)
   */
  public static async getGatewayConfig(): Promise<RazorpayGatewayConfig> {
    if (this.cachedConfig) return this.cachedConfig;
    try {
      const res = await fetch('/api/payments/config');
      if (res.ok) {
        const config = await res.json();
        this.cachedConfig = config;
        return config;
      }
    } catch (e) {
      console.warn('Failed to fetch gateway config:', e);
    }
    return {
      environment: 'test',
      keyId: 'rzp_test_rxscholar_2026',
      isLiveMode: false,
      supportedMethods: {
        upi: true,
        upiIntent: true,
        cards: true,
        netbanking: true,
        wallets: true,
        rxcredits: true,
      },
    };
  }

  /**
   * 1. INITIATES SECURE RAZORPAY ORDER CREATION ON BACKEND
   * The server independently calculates the exact price, creates the Razorpay order,
   * generates HMAC integrity signature, and stores the order with status PENDING.
   */
  public static async createSecureOrder(request: CreateOrderRequest): Promise<CreateOrderResponse> {
    try {
      const response = await fetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Server responded with status ${response.status}`);
      }

      const data: CreateOrderResponse = await response.json();
      return data;
    } catch (err: any) {
      console.error('Error creating secure Razorpay order:', err);
      return {
        success: false,
        order: null as any,
        checkoutPayload: null as any,
        error: err.message || 'Network error while creating Razorpay payment order.',
      };
    }
  }

  /**
   * 2. SUBMITS RAZORPAY PAYMENT DETAILS FOR BACKEND VERIFICATION
   * Checks cryptographic HMAC-SHA256 signature, matches Razorpay order ID & payment ID,
   * validates expected amount vs captured amount, and updates status to PAID.
   */
  public static async verifyPaymentOnServer(request: VerifyPaymentRequest): Promise<VerifyPaymentResponse> {
    try {
      const response = await fetch('/api/payments/razorpay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });

      const data: VerifyPaymentResponse = await response.json();
      return data;
    } catch (err: any) {
      console.error('Error verifying payment on server:', err);
      return {
        success: false,
        status: 'FAILED',
        error: err.message || 'Network failure during cryptographic payment verification.',
        errorCode: 'SECURITY_VALIDATION_FAILED',
      };
    }
  }

  /**
   * 3. POLLS/QUERIES ORDER STATUS DIRECTLY FROM BACKEND
   */
  public static async getOrderStatus(orderId: string): Promise<{
    status: PaymentOrderStatus;
    order?: SecurePaymentOrder;
    error?: string;
  }> {
    try {
      const response = await fetch(`/api/payments/${encodeURIComponent(orderId)}/status`);
      if (!response.ok) {
        throw new Error(`Order status fetch failed with code ${response.status}`);
      }
      const data = await response.json();
      return {
        status: data.order?.status || data.status || 'PENDING',
        order: data.order,
      };
    } catch (err: any) {
      console.error('Error fetching order status:', err);
      return {
        status: 'PENDING',
        error: err.message,
      };
    }
  }

  private static getAdminHeaders(): HeadersInit {
    const token = adminAuthService.getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  /**
   * 4. ADMIN: Fetch all recorded orders, payment transactions, webhooks, and metrics
   */
  public static async getAdminOrders(filters?: {
    status?: PaymentOrderStatus;
    productType?: string;
    search?: string;
  }): Promise<{
    orders: SecurePaymentOrder[];
    payments: PaymentTransactionRecord[];
    webhookEvents: WebhookEventRecord[];
    metrics: AdminPaymentMetrics;
    gatewayConfig: RazorpayGatewayConfig;
  }> {
    try {
      const queryParams = new URLSearchParams();
      if (filters?.status) queryParams.append('status', filters.status);
      if (filters?.productType) queryParams.append('productType', filters.productType);
      if (filters?.search) queryParams.append('search', filters.search);

      const response = await fetch(`/api/payments/admin/orders?${queryParams.toString()}`, {
        headers: this.getAdminHeaders(),
      });
      if (!response.ok) throw new Error('Failed to load admin orders');
      return await response.json();
    } catch (err: any) {
      console.error('Admin order fetch error:', err);
      return {
        orders: [],
        payments: [],
        webhookEvents: [],
        metrics: {
          totalOrders: 0,
          paidOrders: 0,
          pendingOrders: 0,
          processingOrders: 0,
          failedOrders: 0,
          cancelledOrders: 0,
          refundedOrders: 0,
          totalVolumeINR: 0,
          verificationErrorCount: 0,
        },
        gatewayConfig: {
          environment: 'test',
          keyId: 'rzp_test_rxscholar_2026',
          isLiveMode: false,
          supportedMethods: { upi: true, upiIntent: true, cards: true, netbanking: true, wallets: true, rxcredits: true },
        },
      };
    }
  }

  /**
   * 5. ADMIN: Execute an authorized Razorpay refund
   */
  public static async processAdminRefund(orderId: string, refundReason: string): Promise<{
    success: boolean;
    order?: SecurePaymentOrder;
    error?: string;
  }> {
    try {
      const response = await fetch('/api/payments/admin/refund', {
        method: 'POST',
        headers: this.getAdminHeaders(),
        body: JSON.stringify({ orderId, refundReason }),
      });
      return await response.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * 6. SIMULATION & SECURITY TESTING TOOL: Triggers backend test simulation webhook or verify test
   */
  public static async triggerTestWebhook(payload: {
    orderId: string;
    scenario: 'success_webhook' | 'duplicate_webhook' | 'tampered_signature_webhook' | 'failed_payment_webhook';
  }): Promise<{ success: boolean; message: string; data?: any }> {
    try {
      const response = await fetch('/api/payments/test-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return await response.json();
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }

  /**
   * 7. ANDROID HELPER: Formats payload string for Android WebView JSBridge or Native Intent
   */
  public static formatAndroidBridgePayload(payload: RazorpayAndroidPayload): string {
    return JSON.stringify({
      bridgeAction: 'com.razorpay.Checkout.open',
      key: payload.key,
      order_id: payload.orderId,
      amount: payload.amountInPaise,
      currency: payload.currency,
      name: payload.name,
      description: payload.description,
      prefill: payload.prefill,
      theme: { color: payload.themeColor },
      notes: payload.notes,
    });
  }

  /**
   * 8. ADMIN: Fetch full editable master configuration (Gateway, pricing rules, visuals, subscriptions, wallet packs, coupons)
   */
  public static async getAdminMasterConfig(): Promise<MasterAdminPaymentConfig | null> {
    try {
      const response = await fetch('/api/payments/admin/config', {
        headers: this.getAdminHeaders(),
      });
      if (response.ok) {
        return await response.json();
      }
    } catch (err) {
      console.error('Failed to load master payment config:', err);
    }
    return null;
  }

  /**
   * 9. ADMIN: Save updated master payment & dynamic pricing configuration
   */
  public static async saveAdminMasterConfig(config: MasterAdminPaymentConfig): Promise<{
    success: boolean;
    config?: MasterAdminPaymentConfig;
    error?: string;
  }> {
    try {
      const response = await fetch('/api/payments/admin/config', {
        method: 'POST',
        headers: this.getAdminHeaders(),
        body: JSON.stringify(config),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        this.cachedConfig = null; // Clear cached public config
        return { success: true, config: data.config };
      }
      return { success: false, error: data.error || 'Failed to save configuration' };
    } catch (err: any) {
      console.error('Failed to save master payment config:', err);
      return { success: false, error: err.message };
    }
  }

  /**
   * 10. ADMIN: Reset master payment & pricing configuration to factory presets
   */
  public static async resetAdminMasterConfig(): Promise<{
    success: boolean;
    config?: MasterAdminPaymentConfig;
    error?: string;
  }> {
    try {
      const response = await fetch('/api/payments/admin/config/reset', {
        method: 'POST',
        headers: this.getAdminHeaders(),
      });
      const data = await response.json();
      if (response.ok && data.success) {
        this.cachedConfig = null;
        return { success: true, config: data.config };
      }
      return { success: false, error: data.error || 'Failed to reset configuration' };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }
}
