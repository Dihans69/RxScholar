import React, { useState, useEffect } from 'react';
import {
  Receipt,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Download,
  CreditCard,
  Building,
  QrCode,
  Wallet,
  ArrowUpRight,
  Lock,
  Bug,
  Sparkles,
  Smartphone,
  Copy,
  Check,
  Radio,
  FileCode,
  Activity,
  Layers,
  Settings,
  DollarSign,
  Tag,
  Plus,
  Trash2,
  Save,
  CheckCircle,
  HelpCircle,
  Calculator,
  Percent,
  FileText,
  Image,
  ScanLine,
} from 'lucide-react';
import {
  SecurePaymentOrder,
  PaymentOrderStatus,
  AdminPaymentMetrics,
  ProductType,
  PaymentTransactionRecord,
  WebhookEventRecord,
  RazorpayGatewayConfig,
  MasterAdminPaymentConfig,
  AdminMembershipPlanItem,
  AdminWalletPackageItem,
  AdminCouponItem,
} from '../../types/paymentTypes';
import { PaymentService } from '../../services/paymentService';
import { systemControlService, SystemSettings } from '../../services/systemControlService';

export const AdminPaymentManager: React.FC = () => {
  type AdminTab =
    | 'orders'
    | 'gateway-config'
    | 'pricing-rules'
    | 'visuals-pricing'
    | 'detector-pricing'
    | 'membership-plans'
    | 'wallet-packs'
    | 'coupons'
    | 'android'
    | 'security';

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [orders, setOrders] = useState<SecurePaymentOrder[]>([]);
  const [payments, setPayments] = useState<PaymentTransactionRecord[]>([]);
  const [webhookEvents, setWebhookEvents] = useState<WebhookEventRecord[]>([]);
  const [gatewayConfig, setGatewayConfig] = useState<RazorpayGatewayConfig>({
    environment: 'test',
    keyId: 'rzp_test_rxscholar_2026',
    isLiveMode: false,
    supportedMethods: { upi: true, upiIntent: true, cards: true, netbanking: true, wallets: true, rxcredits: true },
  });

  // Master Admin Editable Configuration State
  const [masterConfig, setMasterConfig] = useState<MasterAdminPaymentConfig>({
    gateway: {
      environment: 'test',
      keyId: 'rzp_test_rxscholar_2026',
      keySecret: 'rxscholar_rzp_secret_key_server_only',
      webhookSecret: 'rxscholar_rzp_whsec_hmac_2026',
      isLiveMode: false,
      merchantName: 'RxScholar Academic AI',
      themeColor: '#2563eb',
      currency: 'INR',
      taxRatePercent: 0,
      invoicePrefix: 'RXS-REC-2026-',
      supportEmail: 'support@rxscholar.edu',
      supportPhone: '+91 98765 43210',
      supportedMethods: {
        upi: true,
        upiIntent: true,
        cards: true,
        netbanking: true,
        wallets: true,
        rxcredits: true,
      },
    },
    documents: {
      pharmacyNotesPerPage: 4,
      academicDocumentPerPage: 4,
      presentationPerSlide: 10,
      baseDocumentMinimum: 15,
      researchPaperSurcharge: 25,
      thesisSurcharge: 35,
      systematicReviewSurcharge: 35,
      scientificVisualsSurcharge: 20,
      deepCitationAuditSurcharge: 20,
    },
    visuals: {
      chemicalStructuresFee: 15,
      diagramsFlowchartsFee: 10,
      comparisonTablesFee: 10,
      clinicalInfographicsFee: 25,
      highResFiguresFee: 15,
      molecularPathwaysFee: 15,
    },
    detector: {
      detectorBaseFee: 20,
      detectorPerPageFee: 3,
      detectorMinPages: 1,
    },
    membershipPlans: [
      {
        id: 'free',
        name: 'Starter Academic',
        badge: 'Free Tier',
        monthlyPriceINR: 0,
        annualPriceINR: 0,
        includedMonthlyDocs: 3,
        includedDetectorPages: 5,
        visualDiscountPercent: 0,
        features: ['3 Standard Notes / Mo', 'Basic Citations', 'Standard Formatting'],
        isPopular: false,
        isActive: true,
      },
      {
        id: 'student-pro',
        name: 'Student Pro',
        badge: 'Most Popular',
        monthlyPriceINR: 299,
        annualPriceINR: 2999,
        includedMonthlyDocs: 40,
        includedDetectorPages: 100,
        visualDiscountPercent: 20,
        features: ['Unlimited D.Pharm/B.Pharm Notes', '20% Off Visuals', '100 AI Detector Pages/mo', 'Full Reference Citations'],
        isPopular: true,
        isActive: true,
      },
      {
        id: 'researcher',
        name: 'Researcher / Faculty',
        badge: 'Advanced',
        monthlyPriceINR: 699,
        annualPriceINR: 6999,
        includedMonthlyDocs: 150,
        includedDetectorPages: 500,
        visualDiscountPercent: 50,
        features: ['Systematic Reviews & Thesis Synthesizer', '500 AI Detector Pages', '50% Off HD Chemical Structures', 'Priority GPU Generation'],
        isPopular: false,
        isActive: true,
      },
      {
        id: 'institutional',
        name: 'Institutional Campus License',
        badge: 'Enterprise',
        monthlyPriceINR: 1999,
        annualPriceINR: 19999,
        includedMonthlyDocs: 1000,
        includedDetectorPages: 5000,
        visualDiscountPercent: 100,
        features: ['Unlimited Pharmacy College Access', 'Zero Fee Visuals & Flowcharts', 'LMS & Moodle Integration', 'Dedicated Account Manager'],
        isPopular: false,
        isActive: true,
      },
    ],
    walletPackages: [
      { id: 'pack-50', creditsGranted: 50, priceINR: 50, bonusCredits: 0, badge: 'Starter Top-up', isActive: true },
      { id: 'pack-150', creditsGranted: 150, priceINR: 150, bonusCredits: 15, badge: 'Popular', isActive: true },
      { id: 'pack-500', creditsGranted: 500, priceINR: 500, bonusCredits: 60, badge: 'Best Value (+12%)', isActive: true },
      { id: 'pack-1000', creditsGranted: 1000, priceINR: 1000, bonusCredits: 150, badge: 'Power User (+15%)', isActive: true },
    ],
    coupons: [
      { id: 'c-1', code: 'RXFIRST50', discountPercent: 50, maxDiscountINR: 50, minOrderAmountINR: 30, description: '50% off for first-time pharmacy document download', isActive: true },
      { id: 'c-2', code: 'PHARMASTUDENT', discountPercent: 25, maxDiscountINR: 30, minOrderAmountINR: 20, description: '25% student academic concession', isActive: true },
      { id: 'c-3', code: 'SCHOLAR10', discountPercent: 10, maxDiscountINR: 20, minOrderAmountINR: 15, description: '10% instant discount code', isActive: true },
    ],
    lastUpdated: new Date().toISOString(),
    updatedBy: 'system',
  });

  const [metrics, setMetrics] = useState<AdminPaymentMetrics>({
    totalOrders: 0,
    paidOrders: 0,
    pendingOrders: 0,
    processingOrders: 0,
    failedOrders: 0,
    cancelledOrders: 0,
    refundedOrders: 0,
    totalVolumeINR: 0,
    verificationErrorCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);

  // Secret Visibility Toggles
  const [showKeySecret, setShowKeySecret] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [productFilter, setProductFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected Order for Audit Inspection Modal
  const [selectedOrder, setSelectedOrder] = useState<SecurePaymentOrder | null>(null);
  const [refundReason, setRefundReason] = useState<string>('');
  const [isRefunding, setIsRefunding] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Webhook and Edge Case Tester
  const [testResult, setTestResult] = useState<any | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Live Price Simulator State
  const [simDocType, setSimDocType] = useState<ProductType>('pharmacy-notes');
  const [simPages, setSimPages] = useState<number>(5);
  const [simVisualCount, setSimVisualCount] = useState<number>(2);
  const [simDocSubtype, setSimDocSubtype] = useState<string>('pharmacology');
  const [simCoupon, setSimCoupon] = useState<string>('RXFIRST50');
  const [sysSettings, setSysSettings] = useState<SystemSettings>(systemControlService.getSettings());

  useEffect(() => {
    const unsub = systemControlService.subscribe((next) => setSysSettings(next));
    return unsub;
  }, []);

  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      const [ordersRes, configRes] = await Promise.all([
        PaymentService.getAdminOrders({
          status: statusFilter !== 'ALL' ? (statusFilter as PaymentOrderStatus) : undefined,
          productType: productFilter !== 'ALL' ? productFilter : undefined,
          search: searchQuery || undefined,
        }),
        PaymentService.getAdminMasterConfig(),
      ]);

      setOrders(ordersRes.orders || []);
      setPayments(ordersRes.payments || []);
      setWebhookEvents(ordersRes.webhookEvents || []);
      setMetrics(ordersRes.metrics);
      if (ordersRes.gatewayConfig) setGatewayConfig(ordersRes.gatewayConfig);
      if (configRes) setMasterConfig(configRes);
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [statusFilter, productFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchAllData();
  };

  const handleSaveMasterConfig = async () => {
    setIsSavingConfig(true);
    setSaveSuccessMessage(null);
    const res = await PaymentService.saveAdminMasterConfig(masterConfig);
    setIsSavingConfig(false);
    if (res.success && res.config) {
      setMasterConfig(res.config);
      setSaveSuccessMessage('All payment gateway settings, dynamic rates & coupons saved successfully to backend!');
      setTimeout(() => setSaveSuccessMessage(null), 5000);
    } else {
      alert(`Failed to save configuration: ${res.error}`);
    }
  };

  const handleResetMasterConfig = async () => {
    if (!confirm('Are you sure you want to reset all rates and gateway settings to factory defaults?')) {
      return;
    }
    setIsSavingConfig(true);
    const res = await PaymentService.resetAdminMasterConfig();
    setIsSavingConfig(false);
    if (res.success && res.config) {
      setMasterConfig(res.config);
      setSaveSuccessMessage('Configuration reset to factory defaults.');
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } else {
      alert(`Reset failed: ${res.error}`);
    }
  };

  const handleProcessRefund = async (orderId: string) => {
    if (!refundReason.trim()) {
      alert('Please specify a reason for this authorized refund.');
      return;
    }
    if (!confirm(`Are you sure you want to refund Order ${orderId}? This will revoke access.`)) {
      return;
    }

    setIsRefunding(true);
    const res = await PaymentService.processAdminRefund(orderId, refundReason);
    setIsRefunding(false);

    if (res.success && res.order) {
      setActionMessage(`Refund of ₹${res.order.verifiedAmount || res.order.expectedAmount} processed successfully.`);
      setSelectedOrder(res.order);
      setRefundReason('');
      fetchAllData();
    } else {
      alert(`Refund failed: ${res.error}`);
    }
  };

  const handleRunWebhookTest = async (
    scenario: 'success_webhook' | 'duplicate_webhook' | 'tampered_signature_webhook'
  ) => {
    if (!orders.length) return;
    setIsTesting(true);
    setTestResult(null);

    const targetOrder = orders[0];
    const res = await PaymentService.triggerTestWebhook({
      orderId: targetOrder.id,
      scenario,
    });

    setIsTesting(false);
    setTestResult(res);
    fetchAllData();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Helper for live simulated price calculation
  const calculateSimulatedPrice = () => {
    let base = 0;
    let visual = 0;
    let surcharge = 0;

    if (simDocType === 'pharmacy-notes') {
      base = simPages * masterConfig.documents.pharmacyNotesPerPage;
      visual = simVisualCount * masterConfig.visuals.diagramsFlowchartsFee;
    } else if (simDocType === 'one-time-document') {
      base = simPages * masterConfig.documents.academicDocumentPerPage;
      visual = simVisualCount * masterConfig.visuals.highResFiguresFee;
      if (simDocSubtype === 'research-paper') surcharge = masterConfig.documents.researchPaperSurcharge;
      if (simDocSubtype === 'thesis') surcharge = masterConfig.documents.thesisSurcharge;
    } else if (simDocType === 'presentation') {
      base = simPages * masterConfig.documents.presentationPerSlide;
      visual = simVisualCount * masterConfig.visuals.diagramsFlowchartsFee;
    } else if (simDocType === 'ai-detector-pro') {
      base = masterConfig.detector.detectorBaseFee + simPages * masterConfig.detector.detectorPerPageFee;
    }

    const gross = base + visual + surcharge;
    let discount = 0;

    const matchedCoupon = masterConfig.coupons.find((c) => c.code === simCoupon.trim().toUpperCase() && c.isActive);
    if (matchedCoupon && (!matchedCoupon.minOrderAmountINR || gross >= matchedCoupon.minOrderAmountINR)) {
      const raw = (gross * matchedCoupon.discountPercent) / 100;
      discount = Math.min(raw, matchedCoupon.maxDiscountINR || 9999);
    }

    const net = Math.max(1, Math.round(gross - discount));
    return { base, visual, surcharge, gross, discount, net };
  };

  const simResult = calculateSimulatedPrice();

  return (
    <div id="admin-payment-manager-root" className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6 lg:p-8 font-sans">
      {/* Top Banner & Title Bar */}
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-600/20 text-blue-400 rounded-xl border border-blue-500/30">
                <Receipt className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                  RxScholar Payment & Razorpay Control Suite
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${masterConfig.gateway.environment === 'live' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
                    {masterConfig.gateway.environment === 'live' ? '● LIVE MODE' : '⚙ TEST SANDBOX'}
                  </span>
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Dynamic Admin Controls • Master Pricing Authority • Cryptographic Razorpay Verification
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleResetMasterConfig}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-medium border border-slate-700 transition flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Factory Reset
            </button>
            <button
              onClick={fetchAllData}
              disabled={isLoading}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-medium border border-slate-700 transition flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={handleSaveMasterConfig}
              disabled={isSavingConfig}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow-lg shadow-blue-600/20 transition flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSavingConfig ? 'Saving...' : 'Save All Changes'}
            </button>
          </div>
        </div>

        {/* Success Alert */}
        {saveSuccessMessage && (
          <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>{saveSuccessMessage}</span>
            </div>
            <button onClick={() => setSaveSuccessMessage(null)} className="text-slate-400 hover:text-white text-xs">✕</button>
          </div>
        )}

        {/* Global Payment System Quick Control Bar (Synced with SystemControlService) */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Active Gateway Processor</label>
            <select
              value={sysSettings.paymentSettings.activeGateway}
              onChange={(e) => {
                systemControlService.updatePaymentSettings({ activeGateway: e.target.value as any });
                setSaveSuccessMessage('Active payment gateway updated.');
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
            >
              <option value="stripe">Stripe (Global Cards)</option>
              <option value="razorpay">Razorpay (UPI / Cards / NetBanking)</option>
              <option value="both">Dual Gateway (Auto-Route)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Settlement Currency</label>
            <select
              value={sysSettings.paymentSettings.currency}
              onChange={(e) => {
                systemControlService.updatePaymentSettings({ currency: e.target.value as any });
                setSaveSuccessMessage('Default settlement currency updated.');
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100"
            >
              <option value="USD">USD ($)</option>
              <option value="INR">INR (₹)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">Platform Commission (%)</label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={25}
              value={sysSettings.paymentSettings.platformFeePercentage}
              onChange={(e) =>
                systemControlService.updatePaymentSettings({
                  platformFeePercentage: parseFloat(e.target.value) || 0,
                })
              }
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 tabular-nums"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => {
                const nextMode = !sysSettings.paymentSettings.testMode;
                systemControlService.updatePaymentSettings({ testMode: nextMode });
                setSaveSuccessMessage(`Payment mode switched to ${nextMode ? 'TEST SANDBOX' : 'LIVE PRODUCTION'}.`);
              }}
              className={`flex-1 py-1.5 px-3 rounded-lg font-semibold transition cursor-pointer ${
                sysSettings.paymentSettings.testMode
                  ? 'bg-amber-600/20 text-amber-300 border border-amber-500/40'
                  : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
              }`}
            >
              {sysSettings.paymentSettings.testMode ? 'Mode: Test Sandbox' : 'Mode: Live Prod'}
            </button>
            <button
              type="button"
              onClick={() => {
                const nextPayouts = !sysSettings.paymentSettings.payoutsEnabled;
                systemControlService.updatePaymentSettings({ payoutsEnabled: nextPayouts });
                setSaveSuccessMessage(`Withdrawals & payouts ${nextPayouts ? 'ENABLED' : 'PAUSED'}.`);
              }}
              className={`py-1.5 px-3 rounded-lg font-semibold transition cursor-pointer ${
                sysSettings.paymentSettings.payoutsEnabled
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              {sysSettings.paymentSettings.payoutsEnabled ? 'Payouts On' : 'Payouts Off'}
            </button>
          </div>
        </div>

        {/* Global Performance Metric Ribbons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-slate-400">Total Volume</span>
            <div className="text-xl font-bold text-white mt-1">₹{metrics.totalVolumeINR.toLocaleString()}</div>
            <span className="text-[10px] text-emerald-400 flex items-center gap-0.5 mt-1 font-medium">
              <ArrowUpRight className="w-3 h-3" /> INR Settled
            </span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-slate-400">Paid Orders</span>
            <div className="text-xl font-bold text-emerald-400 mt-1">{metrics.paidOrders}</div>
            <span className="text-[10px] text-slate-500 mt-1 block">Verified signature</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-slate-400">Pending</span>
            <div className="text-xl font-bold text-amber-400 mt-1">{metrics.pendingOrders}</div>
            <span className="text-[10px] text-slate-500 mt-1 block">Awaiting checkout</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-slate-400">Failed / Rejected</span>
            <div className="text-xl font-bold text-rose-400 mt-1">{metrics.failedOrders}</div>
            <span className="text-[10px] text-slate-500 mt-1 block">Tamper/Bank error</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-slate-400">Refunds Issued</span>
            <div className="text-xl font-bold text-purple-400 mt-1">{metrics.refundedOrders}</div>
            <span className="text-[10px] text-slate-500 mt-1 block">Revoked access</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-3.5">
            <span className="text-[11px] font-medium text-slate-400">Active Coupons</span>
            <div className="text-xl font-bold text-cyan-400 mt-1">{masterConfig.coupons.filter(c => c.isActive).length}</div>
            <span className="text-[10px] text-slate-500 mt-1 block">{masterConfig.membershipPlans.length} Plans</span>
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800 scrollbar-none text-xs font-medium">
          {[
            { id: 'orders', label: 'Orders & Audit Ledger', icon: Receipt },
            { id: 'gateway-config', label: 'Razorpay Gateway & Keys', icon: Settings },
            { id: 'pricing-rules', label: 'Document & Page Rates', icon: FileText },
            { id: 'visuals-pricing', label: 'Visuals & Diagrams Fees', icon: Image },
            { id: 'detector-pricing', label: 'AI Detector Rates', icon: ScanLine },
            { id: 'membership-plans', label: 'Subscription Tiers', icon: Layers },
            { id: 'wallet-packs', label: 'RxCredits Bundles', icon: Wallet },
            { id: 'coupons', label: 'Discount Coupons', icon: Tag },
            { id: 'android', label: 'Android SDK Integration', icon: Smartphone },
            { id: 'security', label: 'Security & Webhook Audit', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as AdminTab)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg whitespace-nowrap transition ${
                  isActive
                    ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ==================================================== */}
        {/* TAB 1: ORDERS & AUDIT LEDGER */}
        {/* ==================================================== */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {/* Filter Bar */}
            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex flex-col md:flex-row gap-3 items-center justify-between">
              <form onSubmit={handleSearchSubmit} className="flex-1 w-full flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search Order ID, Razorpay ID, email, student name, receipt..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition"
                >
                  Search
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300">
                  <Filter className="w-3.5 h-3.5 text-slate-500" />
                  <span>Status:</span>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="bg-transparent text-white font-medium focus:outline-none"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="PAID">PAID (Verified)</option>
                    <option value="PENDING">PENDING</option>
                    <option value="FAILED">FAILED</option>
                    <option value="REFUNDED">REFUNDED</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300">
                  <span>Product:</span>
                  <select
                    value={productFilter}
                    onChange={(e) => setProductFilter(e.target.value)}
                    className="bg-transparent text-white font-medium focus:outline-none"
                  >
                    <option value="ALL">All Products</option>
                    <option value="pharmacy-notes">Pharmacy Notes</option>
                    <option value="one-time-document">Academic Doc</option>
                    <option value="presentation">Presentation</option>
                    <option value="membership-subscription">Subscription</option>
                    <option value="rxcredits-wallet">RxCredits Wallet</option>
                    <option value="ai-detector-pro">AI Detector</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Orders Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold">
                      <th className="p-3.5">Internal Order & Receipt</th>
                      <th className="p-3.5">Razorpay Order ID</th>
                      <th className="p-3.5">Customer & Product</th>
                      <th className="p-3.5">Amount (INR)</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5">Created At</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-500">
                          No transaction orders found matching criteria.
                        </td>
                      </tr>
                    ) : (
                      orders.map((order) => {
                        const isPaid = order.status === 'PAID';
                        const isPending = order.status === 'PENDING';
                        const isFailed = order.status === 'FAILED';
                        const isRefunded = order.status === 'REFUNDED';

                        return (
                          <tr key={order.id} className="hover:bg-slate-800/40 transition">
                            <td className="p-3.5">
                              <div className="font-mono font-medium text-blue-400">{order.id}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5 font-mono">{order.receiptNumber || 'No receipt'}</div>
                            </td>
                            <td className="p-3.5">
                              <div className="font-mono text-slate-300">{order.razorpayOrderId || order.providerOrderId || '—'}</div>
                              {order.paymentId && (
                                <div className="text-[10px] text-emerald-400 font-mono flex items-center gap-1 mt-0.5">
                                  <ShieldCheck className="w-3 h-3" />
                                  {order.paymentId}
                                </div>
                              )}
                            </td>
                            <td className="p-3.5">
                              <div className="font-medium text-white">{order.userName || 'Student'}</div>
                              <div className="text-[10px] text-slate-400">{order.userEmail}</div>
                              <div className="inline-block mt-1 px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded text-[10px]">
                                {order.itemDetails?.title || order.productType}
                              </div>
                            </td>
                            <td className="p-3.5">
                              <div className="font-bold text-white">₹{order.verifiedAmount || order.expectedAmount}.00</div>
                              <div className="text-[10px] text-slate-500 uppercase">{order.currency}</div>
                            </td>
                            <td className="p-3.5">
                              {isPaid && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-[11px] font-medium">
                                  <CheckCircle2 className="w-3 h-3" /> PAID
                                </span>
                              )}
                              {isPending && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-full text-[11px] font-medium">
                                  <Clock className="w-3 h-3" /> PENDING
                                </span>
                              )}
                              {isFailed && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-full text-[11px] font-medium">
                                  <XCircle className="w-3 h-3" /> FAILED
                                </span>
                              )}
                              {isRefunded && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-500/20 text-purple-400 border border-purple-500/30 rounded-full text-[11px] font-medium">
                                  <RotateCcw className="w-3 h-3" /> REFUNDED
                                </span>
                              )}
                            </td>
                            <td className="p-3.5 text-slate-400 text-[11px]">
                              {new Date(order.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                            </td>
                            <td className="p-3.5 text-right">
                              <button
                                onClick={() => setSelectedOrder(order)}
                                className="px-2.5 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 hover:text-blue-300 rounded border border-blue-500/30 text-[11px] font-medium transition flex items-center gap-1 ml-auto"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Inspect Audit
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 2: GATEWAY CONFIG & API KEYS */}
        {/* ==================================================== */}
        {activeTab === 'gateway-config' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Primary Gateway Settings Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
                <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Settings className="w-4 h-4 text-blue-400" />
                      Razorpay API Credentials & Environment
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Configure your official merchant keys, webhooks, and sandbox toggle.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: {
                            ...masterConfig.gateway,
                            environment: masterConfig.gateway.environment === 'live' ? 'test' : 'live',
                            isLiveMode: masterConfig.gateway.environment !== 'live',
                          },
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        masterConfig.gateway.environment === 'live'
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                          : 'bg-amber-600 text-white border-amber-500 shadow-sm'
                      }`}
                    >
                      Mode: {masterConfig.gateway.environment.toUpperCase()}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Key ID */}
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-medium">Razorpay Key ID (Public Client Key)</label>
                    <input
                      type="text"
                      value={masterConfig.gateway.keyId}
                      onChange={(e) =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: { ...masterConfig.gateway, keyId: e.target.value },
                        })
                      }
                      placeholder="rzp_test_..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                    />
                    <p className="text-[10px] text-slate-500">Provided in Razorpay Dashboard → Settings → API Keys.</p>
                  </div>

                  {/* Merchant Brand Name */}
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-medium">Merchant Display Name</label>
                    <input
                      type="text"
                      value={masterConfig.gateway.merchantName}
                      onChange={(e) =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: { ...masterConfig.gateway, merchantName: e.target.value },
                        })
                      }
                      placeholder="RxScholar Academic AI"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                    />
                    <p className="text-[10px] text-slate-500">Displayed in Razorpay Standard Checkout & UPI Intent.</p>
                  </div>

                  {/* Key Secret */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-slate-300 font-medium">Razorpay Key Secret (Server-Only)</label>
                      <button
                        type="button"
                        onClick={() => setShowKeySecret(!showKeySecret)}
                        className="text-[10px] text-blue-400 hover:underline flex items-center gap-1"
                      >
                        {showKeySecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {showKeySecret ? 'Hide' : 'Reveal'}
                      </button>
                    </div>
                    <input
                      type={showKeySecret ? 'text' : 'password'}
                      value={masterConfig.gateway.keySecret}
                      onChange={(e) =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: { ...masterConfig.gateway, keySecret: e.target.value },
                        })
                      }
                      placeholder="Razorpay Secret"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                    />
                    <p className="text-[10px] text-slate-500">Used for HMAC-SHA256 signature calculation. Never leaked to frontend.</p>
                  </div>

                  {/* Webhook Secret */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-slate-300 font-medium">Webhook HMAC Secret</label>
                      <button
                        type="button"
                        onClick={() => setShowWebhookSecret(!showWebhookSecret)}
                        className="text-[10px] text-blue-400 hover:underline flex items-center gap-1"
                      >
                        {showWebhookSecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {showWebhookSecret ? 'Hide' : 'Reveal'}
                      </button>
                    </div>
                    <input
                      type={showWebhookSecret ? 'text' : 'password'}
                      value={masterConfig.gateway.webhookSecret}
                      onChange={(e) =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: { ...masterConfig.gateway, webhookSecret: e.target.value },
                        })
                      }
                      placeholder="Webhook Secret"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                    />
                    <p className="text-[10px] text-slate-500">Authenticates X-Razorpay-Signature headers on incoming events.</p>
                  </div>
                </div>

                {/* Theme & Branding */}
                <div className="border-t border-slate-800 pt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-medium">Checkout Theme Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={masterConfig.gateway.themeColor}
                        onChange={(e) =>
                          setMasterConfig({
                            ...masterConfig,
                            gateway: { ...masterConfig.gateway, themeColor: e.target.value },
                          })
                        }
                        className="w-9 h-9 bg-slate-950 border border-slate-800 rounded cursor-pointer p-0.5"
                      />
                      <input
                        type="text"
                        value={masterConfig.gateway.themeColor}
                        onChange={(e) =>
                          setMasterConfig({
                            ...masterConfig,
                            gateway: { ...masterConfig.gateway, themeColor: e.target.value },
                          })
                        }
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-medium">Invoice Number Prefix</label>
                    <input
                      type="text"
                      value={masterConfig.gateway.invoicePrefix}
                      onChange={(e) =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: { ...masterConfig.gateway, invoicePrefix: e.target.value },
                        })
                      }
                      placeholder="RXS-REC-2026-"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-medium">Default Currency</label>
                    <select
                      value={masterConfig.gateway.currency}
                      onChange={(e) =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: { ...masterConfig.gateway, currency: e.target.value as 'INR' | 'USD' },
                        })
                      }
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-medium"
                    >
                      <option value="INR">INR (₹ Indian Rupee)</option>
                      <option value="USD">USD ($ US Dollar)</option>
                    </select>
                  </div>
                </div>

                {/* Support Contact */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-medium">Support Contact Email</label>
                    <input
                      type="email"
                      value={masterConfig.gateway.supportEmail}
                      onChange={(e) =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: { ...masterConfig.gateway, supportEmail: e.target.value },
                        })
                      }
                      placeholder="support@rxscholar.edu"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-medium">Support Phone Number</label>
                    <input
                      type="text"
                      value={masterConfig.gateway.supportPhone}
                      onChange={(e) =>
                        setMasterConfig({
                          ...masterConfig,
                          gateway: { ...masterConfig.gateway, supportPhone: e.target.value },
                        })
                      }
                      placeholder="+91 98765 43210"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Supported Payment Methods Toggles */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="border-b border-slate-800 pb-2">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-emerald-400" />
                    Supported Payment Rails (Merchant Enabled)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Enable or disable specific checkout instruments based on your merchant account tier.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  {[
                    { key: 'upi', label: 'UPI (GPay, PhonePe, Paytm)', icon: QrCode },
                    { key: 'upiIntent', label: 'UPI Intent (Direct App Launch)', icon: Smartphone },
                    { key: 'cards', label: 'Credit & Debit Cards', icon: CreditCard },
                    { key: 'netbanking', label: 'Net Banking (50+ Banks)', icon: Building },
                    { key: 'wallets', label: 'Wallets & Mobikwik', icon: Wallet },
                    { key: 'rxcredits', label: 'RxCredits Wallet (Internal)', icon: Sparkles },
                  ].map((method) => {
                    const Icon = method.icon;
                    const isEnabled = (masterConfig.gateway.supportedMethods as any)[method.key] !== false;
                    return (
                      <button
                        type="button"
                        key={method.key}
                        onClick={() => {
                          const updated = {
                            ...masterConfig.gateway.supportedMethods,
                            [method.key]: !isEnabled,
                          };
                          setMasterConfig({
                            ...masterConfig,
                            gateway: { ...masterConfig.gateway, supportedMethods: updated },
                          });
                        }}
                        className={`p-3 rounded-lg border text-left flex items-start justify-between transition ${
                          isEnabled
                            ? 'bg-blue-600/10 border-blue-500/40 text-blue-300'
                            : 'bg-slate-950 border-slate-800 text-slate-500'
                        }`}
                      >
                        <div className="space-y-1">
                          <Icon className="w-4 h-4 text-blue-400" />
                          <div className="font-medium text-white">{method.label}</div>
                        </div>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${isEnabled ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
                          {isEnabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sidebar Overview & Quick Instructions */}
            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Live Webhook Endpoint URLs
                </h3>
                <p className="text-xs text-slate-400">
                  Configure this webhook URL in your Razorpay Merchant Dashboard under Settings → Webhooks:
                </p>

                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono text-[11px] text-blue-400 break-all flex items-center justify-between">
                  <span>https://your-domain.com/api/webhooks/razorpay</span>
                  <button
                    onClick={() => copyToClipboard('https://your-domain.com/api/webhooks/razorpay')}
                    className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-[11px] text-slate-400 space-y-1.5">
                  <div className="font-semibold text-slate-300">Required Webhook Events:</div>
                  <div className="flex items-center gap-1.5 text-emerald-400">
                    <Check className="w-3 h-3" /> payment.captured
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-400">
                    <Check className="w-3 h-3" /> payment.failed
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-400">
                    <Check className="w-3 h-3" /> order.paid
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-400">
                    <Check className="w-3 h-3" /> refund.processed
                  </div>
                </div>
              </div>

              <div className="bg-blue-950/40 border border-blue-800/40 rounded-xl p-5 space-y-3">
                <h4 className="text-xs font-bold text-blue-300 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" />
                  Auto-Sync Notice
                </h4>
                <p className="text-[11px] text-blue-200/80 leading-relaxed">
                  Changes made in this admin panel immediately update the server's in-memory pricing engine and Razorpay checkout options without requiring a server reboot.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 3: PRICING RULES & DOCUMENT RATES */}
        {/* ==================================================== */}
        {activeTab === 'pricing-rules' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-5">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
                <div className="border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-400" />
                    Academic Documents & Pharmacy Notes Base Rates
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Set per-page pricing, base minimum order charges, and academic surcharges.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl space-y-2">
                    <label className="text-slate-300 font-medium flex items-center justify-between">
                      <span>Pharmacy Notes Rate (Per Page)</span>
                      <span className="text-blue-400 font-bold">₹{masterConfig.documents.pharmacyNotesPerPage}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 font-bold">₹</span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={masterConfig.documents.pharmacyNotesPerPage}
                        onChange={(e) =>
                          setMasterConfig({
                            ...masterConfig,
                            documents: {
                              ...masterConfig.documents,
                              pharmacyNotesPerPage: parseFloat(e.target.value) || 1,
                            },
                          })
                        }
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                      />
                    </div>
                    <p className="text-[10px] text-slate-500">Applies to D.Pharm/B.Pharm high-yield pharmacology & chemistry notes.</p>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl space-y-2">
                    <label className="text-slate-300 font-medium flex items-center justify-between">
                      <span>Academic Document Rate (Per Page)</span>
                      <span className="text-blue-400 font-bold">₹{masterConfig.documents.academicDocumentPerPage}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 font-bold">₹</span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={masterConfig.documents.academicDocumentPerPage}
                        onChange={(e) =>
                          setMasterConfig({
                            ...masterConfig,
                            documents: {
                              ...masterConfig.documents,
                              academicDocumentPerPage: parseFloat(e.target.value) || 1,
                            },
                          })
                        }
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                      />
                    </div>
                    <p className="text-[10px] text-slate-500">Standard rate for one-time document synthesis & monographs.</p>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl space-y-2">
                    <label className="text-slate-300 font-medium flex items-center justify-between">
                      <span>Presentation Rate (Per Slide)</span>
                      <span className="text-blue-400 font-bold">₹{masterConfig.documents.presentationPerSlide}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 font-bold">₹</span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={masterConfig.documents.presentationPerSlide}
                        onChange={(e) =>
                          setMasterConfig({
                            ...masterConfig,
                            documents: {
                              ...masterConfig.documents,
                              presentationPerSlide: parseFloat(e.target.value) || 1,
                            },
                          })
                        }
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                      />
                    </div>
                    <p className="text-[10px] text-slate-500">Scientific deck generation per slide.</p>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl space-y-2">
                    <label className="text-slate-300 font-medium flex items-center justify-between">
                      <span>Base Minimum Document Order</span>
                      <span className="text-blue-400 font-bold">₹{masterConfig.documents.baseDocumentMinimum}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 font-bold">₹</span>
                      <input
                        type="number"
                        min="5"
                        max="500"
                        value={masterConfig.documents.baseDocumentMinimum}
                        onChange={(e) =>
                          setMasterConfig({
                            ...masterConfig,
                            documents: {
                              ...masterConfig.documents,
                              baseDocumentMinimum: parseFloat(e.target.value) || 5,
                            },
                          })
                        }
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                      />
                    </div>
                    <p className="text-[10px] text-slate-500">Floor price for any generated document.</p>
                  </div>
                </div>

                {/* Surcharges Section */}
                <div className="border-t border-slate-800 pt-4 space-y-3">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider text-slate-400">
                    Advanced Research Engine Surcharges
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg space-y-1.5">
                      <div className="text-slate-300 font-medium">Research Paper Add-on</div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 font-bold">₹</span>
                        <input
                          type="number"
                          value={masterConfig.documents.researchPaperSurcharge}
                          onChange={(e) =>
                            setMasterConfig({
                              ...masterConfig,
                              documents: {
                                ...masterConfig.documents,
                                researchPaperSurcharge: parseFloat(e.target.value) || 0,
                              },
                            })
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                        />
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg space-y-1.5">
                      <div className="text-slate-300 font-medium">Thesis Synthesizer Surcharge</div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 font-bold">₹</span>
                        <input
                          type="number"
                          value={masterConfig.documents.thesisSurcharge}
                          onChange={(e) =>
                            setMasterConfig({
                              ...masterConfig,
                              documents: {
                                ...masterConfig.documents,
                                thesisSurcharge: parseFloat(e.target.value) || 0,
                              },
                            })
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                        />
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg space-y-1.5">
                      <div className="text-slate-300 font-medium">Systematic Review Surcharge</div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 font-bold">₹</span>
                        <input
                          type="number"
                          value={masterConfig.documents.systematicReviewSurcharge}
                          onChange={(e) =>
                            setMasterConfig({
                              ...masterConfig,
                              documents: {
                                ...masterConfig.documents,
                                systematicReviewSurcharge: parseFloat(e.target.value) || 0,
                              },
                            })
                          }
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Simulator Sidebox */}
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-emerald-400" />
                  Live Price Simulator
                </h3>
                <p className="text-xs text-slate-400">
                  Simulate live server pricing with your configured rates in real time.
                </p>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">Product Type:</label>
                    <select
                      value={simDocType}
                      onChange={(e) => setSimDocType(e.target.value as ProductType)}
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white"
                    >
                      <option value="pharmacy-notes">Pharmacy Notes (D.Pharm/B.Pharm)</option>
                      <option value="one-time-document">Academic Document</option>
                      <option value="presentation">Presentation Deck</option>
                      <option value="ai-detector-pro">AI Plagiarism Detector</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-400 block mb-1">Page / Slide Count:</label>
                      <input
                        type="number"
                        min="1"
                        value={simPages}
                        onChange={(e) => setSimPages(parseInt(e.target.value) || 1)}
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Visuals Count:</label>
                      <input
                        type="number"
                        min="0"
                        value={simVisualCount}
                        onChange={(e) => setSimVisualCount(parseInt(e.target.value) || 0)}
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-white font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">Apply Coupon Code:</label>
                    <input
                      type="text"
                      value={simCoupon}
                      onChange={(e) => setSimCoupon(e.target.value)}
                      placeholder="e.g. RXFIRST50"
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-white font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Base Amount:</span>
                    <span className="font-mono">₹{simResult.base}.00</span>
                  </div>
                  {simResult.visual > 0 && (
                    <div className="flex justify-between text-slate-400">
                      <span>Visuals Fee:</span>
                      <span className="font-mono">₹{simResult.visual}.00</span>
                    </div>
                  )}
                  {simResult.surcharge > 0 && (
                    <div className="flex justify-between text-slate-400">
                      <span>Research Surcharge:</span>
                      <span className="font-mono">₹{simResult.surcharge}.00</span>
                    </div>
                  )}
                  {simResult.discount > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span>Coupon Discount:</span>
                      <span className="font-mono">-₹{simResult.discount}.00</span>
                    </div>
                  )}
                  <div className="flex justify-between text-white font-bold text-sm border-t border-slate-800 pt-2">
                    <span>Final Calculated Price:</span>
                    <span className="font-mono text-emerald-400">₹{simResult.net}.00 INR</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 4: VISUALS & DIAGRAMS PRICING */}
        {/* ==================================================== */}
        {activeTab === 'visuals-pricing' && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Image className="w-4 h-4 text-purple-400" />
                Scientific Visuals, Chemical Structures & Diagram Fees
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Set individual pricing for each high-yield scientific illustration type.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">Chemical Structures & 2D/3D SAR</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    value={masterConfig.visuals.chemicalStructuresFee}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        visuals: {
                          ...masterConfig.visuals,
                          chemicalStructuresFee: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">IUPAC & SMILES structure renderings.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">Synthesis & Flowchart Diagrams</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    value={masterConfig.visuals.diagramsFlowchartsFee}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        visuals: {
                          ...masterConfig.visuals,
                          diagramsFlowchartsFee: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">Stepwise pharmacological synthesis trees.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">Clinical Comparison Tables</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    value={masterConfig.visuals.comparisonTablesFee}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        visuals: {
                          ...masterConfig.visuals,
                          comparisonTablesFee: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">Drug class & MOA matrix comparisons.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">Clinical Infographics & Explanations</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    value={masterConfig.visuals.clinicalInfographicsFee}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        visuals: {
                          ...masterConfig.visuals,
                          clinicalInfographicsFee: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">High-yield study infographics.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">High-Resolution Scientific Figures</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    value={masterConfig.visuals.highResFiguresFee}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        visuals: {
                          ...masterConfig.visuals,
                          highResFiguresFee: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">300 DPI publication-ready figures.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">Molecular Pathways & PK/PD Schematics</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    value={masterConfig.visuals.molecularPathwaysFee}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        visuals: {
                          ...masterConfig.visuals,
                          molecularPathwaysFee: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">Biochemical receptor cascade pathways.</p>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 5: AI DETECTOR RATES */}
        {/* ==================================================== */}
        {activeTab === 'detector-pricing' && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-cyan-400" />
                AI Plagiarism & Stylometric Detector Pricing
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Configure rates for academic integrity scans and multi-engine AI probability reports.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">Base Scan Fee (Per Document)</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    value={masterConfig.detector.detectorBaseFee}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        detector: {
                          ...masterConfig.detector,
                          detectorBaseFee: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">Fixed engine initialization charge.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">Per-Page Stylometric Fee</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    value={masterConfig.detector.detectorPerPageFee}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        detector: {
                          ...masterConfig.detector,
                          detectorPerPageFee: parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">Incremental charge per scanned page.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <div className="text-slate-300 font-medium">Minimum Page Threshold</div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    value={masterConfig.detector.detectorMinPages}
                    onChange={(e) =>
                      setMasterConfig({
                        ...masterConfig,
                        detector: {
                          ...masterConfig.detector,
                          detectorMinPages: parseInt(e.target.value) || 1,
                        },
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-white font-bold"
                  />
                </div>
                <p className="text-[10px] text-slate-500">Minimum chargeable page count.</p>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 6: MEMBERSHIP PLANS */}
        {/* ==================================================== */}
        {activeTab === 'membership-plans' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Subscription Membership Plans</h3>
                <p className="text-xs text-slate-400 mt-0.5">Edit monthly & annual rates, included quotas, and plan features.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const newPlan: AdminMembershipPlanItem = {
                    id: `custom-plan-${Date.now()}`,
                    name: 'New Custom Tier',
                    badge: 'Custom',
                    monthlyPriceINR: 499,
                    annualPriceINR: 4999,
                    includedMonthlyDocs: 50,
                    includedDetectorPages: 150,
                    visualDiscountPercent: 25,
                    features: ['Custom Benefit 1', 'Priority Support'],
                    isPopular: false,
                    isActive: true,
                  };
                  setMasterConfig({
                    ...masterConfig,
                    membershipPlans: [...masterConfig.membershipPlans, newPlan],
                  });
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add New Plan
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {masterConfig.membershipPlans.map((plan, idx) => (
                <div
                  key={plan.id}
                  className={`bg-slate-900 border rounded-xl p-5 space-y-4 ${
                    plan.isPopular ? 'border-blue-500/60 shadow-lg shadow-blue-500/10' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={plan.name}
                        onChange={(e) => {
                          const updated = [...masterConfig.membershipPlans];
                          updated[idx].name = e.target.value;
                          setMasterConfig({ ...masterConfig, membershipPlans: updated });
                        }}
                        className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-sm font-bold text-white"
                      />
                      <input
                        type="text"
                        value={plan.badge || ''}
                        placeholder="Badge"
                        onChange={(e) => {
                          const updated = [...masterConfig.membershipPlans];
                          updated[idx].badge = e.target.value;
                          setMasterConfig({ ...masterConfig, membershipPlans: updated });
                        }}
                        className="bg-slate-950 border border-slate-800 rounded px-2 py-0.5 text-xs text-blue-400 font-medium w-24"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const updated = [...masterConfig.membershipPlans];
                          updated[idx].isActive = !updated[idx].isActive;
                          setMasterConfig({ ...masterConfig, membershipPlans: updated });
                        }}
                        className={`text-[10px] px-2 py-1 rounded font-bold ${
                          plan.isActive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        {plan.isActive ? 'ACTIVE' : 'DISABLED'}
                      </button>

                      {masterConfig.membershipPlans.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const updated = masterConfig.membershipPlans.filter((_, i) => i !== idx);
                            setMasterConfig({ ...masterConfig, membershipPlans: updated });
                          }}
                          className="text-slate-500 hover:text-rose-400 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-slate-950 border border-slate-800 p-2.5 rounded-lg space-y-1">
                      <span className="text-slate-400">Monthly Price (INR)</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 font-bold">₹</span>
                        <input
                          type="number"
                          value={plan.monthlyPriceINR}
                          onChange={(e) => {
                            const updated = [...masterConfig.membershipPlans];
                            updated[idx].monthlyPriceINR = parseFloat(e.target.value) || 0;
                            setMasterConfig({ ...masterConfig, membershipPlans: updated });
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                        />
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 p-2.5 rounded-lg space-y-1">
                      <span className="text-slate-400">Annual Price (INR)</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 font-bold">₹</span>
                        <input
                          type="number"
                          value={plan.annualPriceINR}
                          onChange={(e) => {
                            const updated = [...masterConfig.membershipPlans];
                            updated[idx].annualPriceINR = parseFloat(e.target.value) || 0;
                            setMasterConfig({ ...masterConfig, membershipPlans: updated });
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                        />
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 p-2.5 rounded-lg space-y-1">
                      <span className="text-slate-400">Included Monthly Docs</span>
                      <input
                        type="number"
                        value={plan.includedMonthlyDocs}
                        onChange={(e) => {
                          const updated = [...masterConfig.membershipPlans];
                          updated[idx].includedMonthlyDocs = parseInt(e.target.value) || 0;
                          setMasterConfig({ ...masterConfig, membershipPlans: updated });
                        }}
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                      />
                    </div>

                    <div className="bg-slate-950 border border-slate-800 p-2.5 rounded-lg space-y-1">
                      <span className="text-slate-400">Visuals Discount (%)</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={plan.visualDiscountPercent}
                        onChange={(e) => {
                          const updated = [...masterConfig.membershipPlans];
                          updated[idx].visualDiscountPercent = parseInt(e.target.value) || 0;
                          setMasterConfig({ ...masterConfig, membershipPlans: updated });
                        }}
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 7: RXCREDITS WALLET PACKS */}
        {/* ==================================================== */}
        {activeTab === 'wallet-packs' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">RxCredits Top-up Packages</h3>
                <p className="text-xs text-slate-400 mt-0.5">Define prepaid wallet bundle denominations and bonus credit rewards.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const newPack: AdminWalletPackageItem = {
                    id: `pack-${Date.now()}`,
                    creditsGranted: 250,
                    priceINR: 250,
                    bonusCredits: 25,
                    badge: 'Custom Top-up',
                    isActive: true,
                  };
                  setMasterConfig({
                    ...masterConfig,
                    walletPackages: [...masterConfig.walletPackages, newPack],
                  });
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Bundle
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {masterConfig.walletPackages.map((pack, idx) => (
                <div key={pack.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <input
                      type="text"
                      value={pack.badge}
                      onChange={(e) => {
                        const updated = [...masterConfig.walletPackages];
                        updated[idx].badge = e.target.value;
                        setMasterConfig({ ...masterConfig, walletPackages: updated });
                      }}
                      className="bg-slate-950 border border-slate-800 rounded px-2 py-0.5 text-xs text-blue-400 font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const updated = [...masterConfig.walletPackages];
                        updated[idx].isActive = !updated[idx].isActive;
                        setMasterConfig({ ...masterConfig, walletPackages: updated });
                      }}
                      className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                        pack.isActive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {pack.isActive ? 'ACTIVE' : 'OFF'}
                    </button>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="text-slate-400 block mb-1">Price INR:</span>
                      <div className="flex items-center gap-1">
                        <span className="text-slate-500 font-bold">₹</span>
                        <input
                          type="number"
                          value={pack.priceINR}
                          onChange={(e) => {
                            const updated = [...masterConfig.walletPackages];
                            updated[idx].priceINR = parseFloat(e.target.value) || 0;
                            setMasterConfig({ ...masterConfig, walletPackages: updated });
                          }}
                          className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="text-slate-400 block mb-1">Credits Granted:</span>
                      <input
                        type="number"
                        value={pack.creditsGranted}
                        onChange={(e) => {
                          const updated = [...masterConfig.walletPackages];
                          updated[idx].creditsGranted = parseInt(e.target.value) || 0;
                          setMasterConfig({ ...masterConfig, walletPackages: updated });
                        }}
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                      />
                    </div>

                    <div>
                      <span className="text-slate-400 block mb-1">Bonus Credits:</span>
                      <input
                        type="number"
                        value={pack.bonusCredits}
                        onChange={(e) => {
                          const updated = [...masterConfig.walletPackages];
                          updated[idx].bonusCredits = parseInt(e.target.value) || 0;
                          setMasterConfig({ ...masterConfig, walletPackages: updated });
                        }}
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white font-bold"
                      />
                    </div>
                  </div>

                  {masterConfig.walletPackages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated = masterConfig.walletPackages.filter((_, i) => i !== idx);
                        setMasterConfig({ ...masterConfig, walletPackages: updated });
                      }}
                      className="w-full py-1 text-[11px] text-slate-500 hover:text-rose-400 transition text-center"
                    >
                      Delete Pack
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 8: DISCOUNT COUPONS */}
        {/* ==================================================== */}
        {activeTab === 'coupons' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Promotional Discount Coupons</h3>
                <p className="text-xs text-slate-400 mt-0.5">Manage promo codes, discount percentages, and maximum caps.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const newCoupon: AdminCouponItem = {
                    id: `c-${Date.now()}`,
                    code: 'NEWCODE',
                    discountPercent: 20,
                    maxDiscountINR: 40,
                    minOrderAmountINR: 25,
                    description: 'Special student discount',
                    isActive: true,
                  };
                  setMasterConfig({
                    ...masterConfig,
                    coupons: [...masterConfig.coupons, newCoupon],
                  });
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Coupon
              </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold">
                    <th className="p-3.5">Coupon Code</th>
                    <th className="p-3.5">Discount %</th>
                    <th className="p-3.5">Max Cap (INR)</th>
                    <th className="p-3.5">Min Order (INR)</th>
                    <th className="p-3.5">Description</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {masterConfig.coupons.map((coupon, idx) => (
                    <tr key={coupon.id} className="hover:bg-slate-800/40 transition">
                      <td className="p-3.5 font-mono font-bold text-blue-400">
                        <input
                          type="text"
                          value={coupon.code}
                          onChange={(e) => {
                            const updated = [...masterConfig.coupons];
                            updated[idx].code = e.target.value.toUpperCase();
                            setMasterConfig({ ...masterConfig, coupons: updated });
                          }}
                          className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-xs text-white font-mono uppercase font-bold"
                        />
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            max="100"
                            value={coupon.discountPercent}
                            onChange={(e) => {
                              const updated = [...masterConfig.coupons];
                              updated[idx].discountPercent = parseFloat(e.target.value) || 0;
                              setMasterConfig({ ...masterConfig, coupons: updated });
                            }}
                            className="w-16 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white font-bold"
                          />
                          <span className="text-slate-400">%</span>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1">
                          <span className="text-slate-500">₹</span>
                          <input
                            type="number"
                            value={coupon.maxDiscountINR}
                            onChange={(e) => {
                              const updated = [...masterConfig.coupons];
                              updated[idx].maxDiscountINR = parseFloat(e.target.value) || 0;
                              setMasterConfig({ ...masterConfig, coupons: updated });
                            }}
                            className="w-16 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white font-bold"
                          />
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1">
                          <span className="text-slate-500">₹</span>
                          <input
                            type="number"
                            value={coupon.minOrderAmountINR}
                            onChange={(e) => {
                              const updated = [...masterConfig.coupons];
                              updated[idx].minOrderAmountINR = parseFloat(e.target.value) || 0;
                              setMasterConfig({ ...masterConfig, coupons: updated });
                            }}
                            className="w-16 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white font-bold"
                          />
                        </div>
                      </td>
                      <td className="p-3.5">
                        <input
                          type="text"
                          value={coupon.description}
                          onChange={(e) => {
                            const updated = [...masterConfig.coupons];
                            updated[idx].description = e.target.value;
                            setMasterConfig({ ...masterConfig, coupons: updated });
                          }}
                          className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-xs text-slate-300"
                        />
                      </td>
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...masterConfig.coupons];
                            updated[idx].isActive = !updated[idx].isActive;
                            setMasterConfig({ ...masterConfig, coupons: updated });
                          }}
                          className={`text-[10px] px-2 py-1 rounded font-bold ${
                            coupon.isActive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
                          }`}
                        >
                          {coupon.isActive ? 'ACTIVE' : 'OFF'}
                        </button>
                      </td>
                      <td className="p-3.5 text-right">
                        {masterConfig.coupons.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = masterConfig.coupons.filter((_, i) => i !== idx);
                              setMasterConfig({ ...masterConfig, coupons: updated });
                            }}
                            className="text-slate-500 hover:text-rose-400 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 9: ANDROID SDK INTEGRATION */}
        {/* ==================================================== */}
        {activeTab === 'android' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                Android Native Razorpay SDK Implementation
              </h3>
              <p className="text-xs text-slate-400">
                Official Kotlin code to invoke Razorpay Checkout in the RxScholar Android app:
              </p>

              <div className="relative">
                <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-[11px] font-mono text-emerald-300 overflow-x-auto">
{`// RxScholar PaymentActivity.kt
import com.razorpay.Checkout
import org.json.JSONObject

class PaymentActivity : AppCompatActivity(), PaymentResultListener {

  fun startPayment(androidPayloadJson: String) {
    val co = Checkout()
    co.setKeyID("${masterConfig.gateway.keyId}")

    try {
      val options = JSONObject(androidPayloadJson)
      co.open(this, options)
    } catch (e: Exception) {
      Toast.makeText(this, "Payment Error: " + e.message, Toast.LENGTH_SHORT).show()
    }
  }

  override fun onPaymentSuccess(razorpayPaymentId: String?) {
    // Send to Backend for signature verification & unlock
    verifyWithRxScholarServer(razorpayPaymentId)
  }

  override fun onPaymentError(code: Int, response: String?) {
    // Handle user dismiss or failure
  }
}`}
                </pre>
                <button
                  onClick={() =>
                    copyToClipboard(
                      `// RxScholar Android Integration\nCheckout.setKeyID("${masterConfig.gateway.keyId}")`
                    )
                  }
                  className="absolute top-3 right-3 px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <QrCode className="w-4 h-4 text-blue-400" />
                Live UPI Intent Deep Link Preview
              </h3>
              <p className="text-xs text-slate-400">
                When a student clicks "Pay with GPay / PhonePe / Paytm" on mobile, this URI scheme triggers native banking apps directly:
              </p>

              <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl font-mono text-[11px] text-blue-300 break-all space-y-2">
                <span className="text-slate-500 font-sans block text-[10px]">Generated Intent URI:</span>
                <div>
                  upi://pay?pa=rxscholar.merchant@razorpay&pn={encodeURIComponent(masterConfig.gateway.merchantName)}&am=45.00&cu=INR&tr=ord_sample_preview&tn={encodeURIComponent('RxScholar Academic Resource')}
                </div>
              </div>

              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-300 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Compliant with NPCI & RBI UPI Guidelines
                </div>
                <div className="text-[11px] text-emerald-400/80">
                  Includes unique transaction reference (<code className="font-mono text-white">tr</code>), payee name verification, and automatic tamper detection.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 10: SECURITY & WEBHOOK AUDIT */}
        {/* ==================================================== */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Interactive Security Test Suite (Verify Defense Mechanisms)
              </h3>
              <p className="text-xs text-slate-400">
                Test the backend's tamper-proofing and idempotency defenses against forged payloads or replay attacks:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => handleRunWebhookTest('success_webhook')}
                  disabled={isTesting || orders.length === 0}
                  className="p-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl text-left space-y-1 transition disabled:opacity-50"
                >
                  <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Test Valid Webhook
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Simulates authentic Razorpay event. Should transition order to PAID.
                  </div>
                </button>

                <button
                  onClick={() => handleRunWebhookTest('duplicate_webhook')}
                  disabled={isTesting || orders.length === 0}
                  className="p-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl text-left space-y-1 transition disabled:opacity-50"
                >
                  <div className="text-xs font-bold text-blue-400 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Test Idempotency Lock
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Sends duplicate event ID. Server must lock without double crediting.
                  </div>
                </button>

                <button
                  onClick={() => handleRunWebhookTest('tampered_signature_webhook')}
                  disabled={isTesting || orders.length === 0}
                  className="p-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl text-left space-y-1 transition disabled:opacity-50"
                >
                  <div className="text-xs font-bold text-rose-400 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" /> Test Forged Signature
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Sends tampered HMAC signature. Backend must return 401 Unauthorized.
                  </div>
                </button>
              </div>

              {testResult && (
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-blue-400" />
                    Test Execution Result:
                  </div>
                  <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto p-2 bg-slate-900 rounded">
                    {JSON.stringify(testResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Webhook Events Log Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-400" />
                Raw Webhook Ingress Audit Logs
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 font-semibold">
                      <th className="p-3">Event ID</th>
                      <th className="p-3">Event Type</th>
                      <th className="p-3">Received Time</th>
                      <th className="p-3">Processing Status</th>
                      <th className="p-3">Audit Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {webhookEvents.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-slate-500">
                          No webhook events logged yet.
                        </td>
                      </tr>
                    ) : (
                      webhookEvents.map((evt) => (
                        <tr key={evt.eventId} className="hover:bg-slate-800/40 transition">
                          <td className="p-3 font-mono text-blue-400">{evt.eventId}</td>
                          <td className="p-3 font-mono text-slate-300">{evt.eventType}</td>
                          <td className="p-3 text-slate-400">
                            {new Date(evt.receivedTimestamp).toLocaleTimeString()}
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                evt.processingStatus === 'PROCESSED'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : evt.processingStatus === 'DUPLICATE_IGNORED'
                                  ? 'bg-blue-500/20 text-blue-400'
                                  : 'bg-rose-500/20 text-rose-400'
                              }`}
                            >
                              {evt.processingStatus}
                            </span>
                          </td>
                          <td className="p-3 text-slate-400 text-[11px]">{evt.processedNote}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* INSPECT ORDER AUDIT MODAL */}
        {/* ==================================================== */}
        {selectedOrder && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-blue-400" />
                    Transaction Audit Ledger: {selectedOrder.id}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Receipt: <span className="font-mono text-slate-200">{selectedOrder.receiptNumber}</span>
                  </p>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-1 text-slate-400 hover:text-white rounded-lg"
                >
                  ✕
                </button>
              </div>

              {/* Order Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Status</span>
                  <span className="font-bold text-emerald-400 text-sm">{selectedOrder.status}</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Amount</span>
                  <span className="font-bold text-white text-sm">₹{selectedOrder.verifiedAmount || selectedOrder.expectedAmount}.00</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Customer</span>
                  <span className="font-bold text-slate-200 truncate block">{selectedOrder.userName}</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">Payment Method</span>
                  <span className="font-bold text-blue-400 uppercase">{selectedOrder.paymentMethod || 'UPI'}</span>
                </div>
              </div>

              {/* Audit Trail Timeline */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Cryptographic Verification Timeline
                </h4>
                <div className="space-y-2">
                  {selectedOrder.auditTrail?.map((entry, i) => (
                    <div
                      key={i}
                      className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-blue-400">{entry.status}</span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {new Date(entry.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-300 text-[11px]">{entry.note}</p>
                      <div className="text-[10px] text-slate-500">Verified by: {entry.verifiedBy}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Authorized Refund Action */}
              {selectedOrder.status === 'PAID' && (
                <div className="p-4 bg-rose-950/20 border border-rose-800/40 rounded-xl space-y-3">
                  <h4 className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5" />
                    Process Authorized Refund
                  </h4>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Specify reason for refund (e.g., student accidental duplicate charge)..."
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                    />
                    <button
                      onClick={() => handleProcessRefund(selectedOrder.id)}
                      disabled={isRefunding}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50"
                    >
                      {isRefunding ? 'Refunding...' : 'Confirm Refund'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
export default AdminPaymentManager;
