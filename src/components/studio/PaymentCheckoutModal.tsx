import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  QrCode,
  Wallet,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  Tag,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Receipt,
  Download,
  Lock,
  RefreshCw,
  Clock,
  Building,
  AlertTriangle,
  FileCheck2,
  Bug,
  Smartphone,
  Copy,
  Check,
  Globe,
  ExternalLink,
} from 'lucide-react';
import {
  DocumentPricingBreakdown,
  StudioPricingConfig,
  UserStudioWallet,
  PaymentTransaction,
} from '../../types/writingStudioTypes';
import {
  SecurePaymentOrder,
  PaymentOrderStatus,
  PaymentMethod,
  ProductType,
  RazorpayGatewayConfig,
} from '../../types/paymentTypes';
import { PaymentService } from '../../services/paymentService';
import { StudioService } from '../../services/studioService';

export interface PaymentCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  pricingBreakdown?: DocumentPricingBreakdown;
  documentTitle?: string;
  documentId?: string;
  amountINR?: number;
  title?: string;
  description?: string;
  productType?: ProductType;
  pagesCount?: number;
  slidesCount?: number;
  visualOptions?: string[];
  pricingConfig?: StudioPricingConfig;
  userWallet?: UserStudioWallet;
  onPaymentSuccess?: (transaction: PaymentTransaction) => void;
  onSuccess?: () => void;
  onWalletUpdate?: (newWallet: UserStudioWallet) => void;
}

type CheckoutPhase =
  | 'ORDER_PREVIEW' // Showing invoice & selecting payment method
  | 'VERIFYING_PAYMENT' // Server is verifying cryptographic proof & gateway response
  | 'VERIFICATION_SUCCESS' // Backend returned status === 'PAID'
  | 'VERIFICATION_FAILED' // Backend rejected transaction
  | 'VERIFICATION_PENDING' // Gateway verification pending / polling
  | 'PAYMENT_CANCELLED'; // User cancelled or timed out

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  isOpen,
  onClose,
  pricingBreakdown,
  documentTitle,
  documentId,
  amountINR,
  title,
  description,
  productType = 'one-time-document',
  pagesCount,
  slidesCount,
  visualOptions,
  pricingConfig = StudioService.getPricingConfig(),
  userWallet = StudioService.getUserWallet(),
  onPaymentSuccess,
  onSuccess,
  onWalletUpdate,
}) => {
  const displayTitle = title || documentTitle || 'RxScholar Academic Resource';
  const effectiveProductType: ProductType =
    (productType as ProductType) ||
    (pricingBreakdown?.docType === 'seminar-presentation'
      ? ('presentation' as ProductType)
      : title?.includes('Notes')
      ? ('pharmacy-notes' as ProductType)
      : ('one-time-document' as ProductType));

  // Core Phase state
  const [phase, setPhase] = useState<CheckoutPhase>('ORDER_PREVIEW');
  const [createdOrder, setCreatedOrder] = useState<SecurePaymentOrder | null>(null);
  const [isInitializingOrder, setIsInitializingOrder] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [gatewayConfig, setGatewayConfig] = useState<RazorpayGatewayConfig | null>(null);
  const [razorpayScriptLoaded, setRazorpayScriptLoaded] = useState(false);

  // Method and Payment Inputs
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('upi');
  const [upiSubOption, setUpiSubOption] = useState<'qr' | 'intent' | 'vpa'>('qr');
  const [upiId, setUpiId] = useState('scholar.student@oksbi');
  const [selectedBank, setSelectedBank] = useState('State Bank of India (SBI)');
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8821');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvv, setCardCvv] = useState('•••');
  const [cardName, setCardName] = useState('Alex Chen');

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);

  // Verification & Error results from backend
  const [verifiedOrder, setVerifiedOrder] = useState<SecurePaymentOrder | null>(null);
  const [verificationError, setVerificationError] = useState<{
    title: string;
    message: string;
    code?: string;
  } | null>(null);

  // Verification progress steps animation state
  const [verificationStepIndex, setVerificationStepIndex] = useState(0);
  const [showSecurityTester, setShowSecurityTester] = useState(false);
  const [showAndroidPayload, setShowAndroidPayload] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [pollingAttempt, setPollingAttempt] = useState(0);

  // 1. Load Razorpay Script and Gateway config on mount
  useEffect(() => {
    if (isOpen) {
      PaymentService.getGatewayConfig().then(setGatewayConfig);
      PaymentService.loadRazorpayScript().then(setRazorpayScriptLoaded);
      initServerOrder();
    } else {
      setPhase('ORDER_PREVIEW');
      setCreatedOrder(null);
      setVerifiedOrder(null);
      setVerificationError(null);
      setAppliedCoupon(null);
      setCouponInput('');
      setCouponSuccess(null);
      setCouponError(null);
    }
  }, [isOpen]);

  // 2. Initial Order Creation on Server whenever modal opens or coupon changes
  const initServerOrder = async (couponToApply?: string) => {
    setIsInitializingOrder(true);
    setInitError(null);

    const calculatedPages = pagesCount || pricingBreakdown?.pagesCount || 3;
    const calculatedSlides = slidesCount || pricingBreakdown?.slidesCount || 0;
    const calculatedVisuals =
      visualOptions ||
      (pricingBreakdown?.visualDetails ? pricingBreakdown.visualDetails.map((v) => v.item) : ['diagrams']);

    const res = await PaymentService.createSecureOrder({
      userId: 'demo-student-1',
      userEmail: 'alex.student@rxscholar.edu',
      userName: 'Alex Chen',
      userContact: '+919876543210',
      productType: effectiveProductType,
      itemDetails: {
        title: displayTitle,
        description: description || 'RxScholar Resource Checkout',
        documentId,
        docType: pricingBreakdown?.docType || (effectiveProductType === 'pharmacy-notes' ? 'pharmacy-notes' : 'academic-paper'),
        pagesCount: calculatedPages,
        slidesCount: calculatedSlides,
        visualOptions: calculatedVisuals,
        couponCode: couponToApply,
        academicLevel: 'B.Pharm / Pharm.D',
        courseName: 'Pharmaceutical Sciences',
      },
    });

    setIsInitializingOrder(false);

    if (res.success && res.order) {
      setCreatedOrder(res.order);
      if (couponToApply && res.order.itemDetails.discountAmount && res.order.itemDetails.discountAmount > 0) {
        setAppliedCoupon(couponToApply);
        setCouponSuccess(`Coupon ${couponToApply} applied! Saved ₹${res.order.itemDetails.discountAmount}`);
        setCouponError(null);
      }
    } else {
      setInitError(res.error || 'Failed to initialize secure order on backend.');
    }
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const code = couponInput.trim().toUpperCase();
    if (code === 'RXFIRST50' || code === 'PHARMASTUDENT' || code === 'SCHOLAR10') {
      initServerOrder(code);
    } else {
      setCouponError('Invalid coupon code. Try RXFIRST50, PHARMASTUDENT, or SCHOLAR10');
      setCouponSuccess(null);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponSuccess(null);
    setCouponError(null);
    initServerOrder(undefined);
  };

  // 3. EXECUTE PAYMENT & SECURE BACKEND VERIFICATION FLOW
  const handleProceedPayment = async (testScenario?: any) => {
    if (!createdOrder) return;

    // Check wallet balance if selected
    if (selectedMethod === 'rxcredits-wallet') {
      const balance = userWallet?.creditsBalance ?? 0;
      if (balance < createdOrder.expectedAmount) {
        setVerificationError({
          title: 'Insufficient Wallet Credits',
          message: `Your RxCredits balance is ₹${balance}, but this order requires ₹${createdOrder.expectedAmount}. Please choose UPI, Card, or Top Up.`,
          code: 'INSUFFICIENT_WALLET_BALANCE',
        });
        setPhase('VERIFICATION_FAILED');
        return;
      }
    }

    // STRICT SUCCESS SCREEN RULE:
    // Show "Verifying Your Payment with Razorpay..." immediately.
    setPhase('VERIFYING_PAYMENT');
    setVerificationStepIndex(0);

    const generatedPaymentId = `pay_rzp_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const computedSignature = `rzp_sig_valid_${Date.now().toString(36)}_${Math.random().toString(36)}`;

    // Step 1: Transmitting
    setTimeout(() => {
      setVerificationStepIndex(1);
    }, 400);

    // Step 2: Validating HMAC Signature
    setTimeout(() => {
      setVerificationStepIndex(2);
    }, 900);

    // Step 3: Verifying amount & issuing unlock token
    setTimeout(async () => {
      setVerificationStepIndex(3);

      const verifyRes = await PaymentService.verifyPaymentOnServer({
        orderId: createdOrder.id,
        providerOrderId: createdOrder.providerOrderId,
        paymentId: generatedPaymentId,
        razorpay_order_id: createdOrder.providerOrderId,
        razorpay_payment_id: generatedPaymentId,
        razorpay_signature: testScenario === 'tampered_razorpay_signature' ? 'forged_fake_sig_xyz' : computedSignature,
        serverOrderSignature: createdOrder.serverOrderSignature,
        paymentMethod: selectedMethod,
        upiVpa: selectedMethod === 'upi' ? upiId : undefined,
        bankName: selectedMethod === 'netbanking' ? selectedBank : 'Encrypted Card Gateway',
        testScenario: testScenario || 'normal_success',
      });

      if (verifyRes.success && verifyRes.status === 'PAID' && verifyRes.order) {
        // ONLY AFTER BACKEND CONFIRMS "PAID":
        setVerifiedOrder(verifyRes.order);
        setPhase('VERIFICATION_SUCCESS');

        // Update local wallet if wallet was used
        if (selectedMethod === 'rxcredits-wallet' && userWallet) {
          const updated: UserStudioWallet = {
            ...userWallet,
            creditsBalance: Math.max(0, userWallet.creditsBalance - verifyRes.order.expectedAmount),
            documentsGeneratedThisMonth: userWallet.documentsGeneratedThisMonth + 1,
          };
          StudioService.saveUserWallet(updated);
          onWalletUpdate?.(updated);
        }

        // Map to legacy transaction model
        const legacyTxn: PaymentTransaction = {
          id: verifyRes.order.id,
          userId: verifyRes.order.userId,
          userEmail: verifyRes.order.userEmail,
          userName: verifyRes.order.userName,
          documentId: verifyRes.order.itemDetails.documentId || documentId,
          documentTitle: verifyRes.order.itemDetails.title,
          amountINR: verifyRes.order.verifiedAmount || verifyRes.order.expectedAmount,
          currency: 'INR',
          type: verifyRes.order.productType === 'membership-subscription' ? 'membership-subscription' : 'one-time-document',
          paymentMethod: selectedMethod === 'wallet' ? 'rxcredits-wallet' : selectedMethod,
          status: 'verified-success',
          transactionRef: verifyRes.order.transactionRef,
          receiptNumber: verifyRes.order.receiptNumber,
          upiVpa: verifyRes.order.upiVpa,
          bankName: verifyRes.order.bankName,
          createdAt: verifyRes.order.createdAt,
          verifiedAt: verifyRes.order.verifiedAt,
        };

        onPaymentSuccess?.(legacyTxn);
        onSuccess?.();
      } else {
        // VERIFICATION FAILED OR REJECTED
        setPhase('VERIFICATION_FAILED');
        setVerificationError({
          title:
            verifyRes.errorCode === 'RAZORPAY_SIGNATURE_MISMATCH' || verifyRes.errorCode === 'INVALID_SIGNATURE'
              ? 'Razorpay Cryptographic Signature Mismatch'
              : verifyRes.errorCode === 'AMOUNT_MISMATCH'
              ? 'Order Amount Mismatch'
              : verifyRes.errorCode === 'INSUFFICIENT_WALLET_BALANCE'
              ? 'Insufficient Wallet Balance'
              : 'Payment Verification Failed',
          message: verifyRes.error || 'The payment could not be securely verified by the backend.',
          code: verifyRes.errorCode,
        });
      }
    }, 1500);
  };

  // Poll status helper for pending verification
  const handleRecheckStatus = async () => {
    if (!createdOrder) return;
    setPollingAttempt((prev) => prev + 1);
    const res = await PaymentService.getOrderStatus(createdOrder.id);
    if (res.status === 'PAID' && res.order) {
      setVerifiedOrder(res.order);
      setPhase('VERIFICATION_SUCCESS');
      onSuccess?.();
    } else {
      setPhase('VERIFICATION_PENDING');
    }
  };

  const currentPrice = createdOrder?.expectedAmount ?? (amountINR || 35);
  const currentPaise = createdOrder?.expectedAmountPaise ?? currentPrice * 100;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-auto relative">
        {/* Top Header */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base tracking-tight text-white">
                  RxScholar Secure Checkout
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Razorpay Gateway
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30">
                  {gatewayConfig?.isLiveMode ? 'Live Mode' : 'Test Mode'}
                </span>
              </div>
              <p className="text-xs text-slate-300 line-clamp-1">{displayTitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Phase 1: ORDER PREVIEW & PAYMENT METHOD */}
        {phase === 'ORDER_PREVIEW' && (
          <div className="p-6 space-y-5">
            {isInitializingOrder ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-slate-600 font-semibold">
                  Creating secure pending order on Razorpay backend & computing price...
                </p>
              </div>
            ) : initError ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs space-y-2">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  Order Initialization Error
                </div>
                <p>{initError}</p>
                <button
                  onClick={() => initServerOrder()}
                  className="px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                {/* Itemized Price Breakdown */}
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs space-y-2.5">
                  <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px] pb-1 border-b border-slate-200 flex justify-between">
                    <span>Order Item & Service</span>
                    <span>Verified Fee (INR)</span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span className="font-medium text-slate-800">
                      {createdOrder?.itemDetails?.title || displayTitle}
                    </span>
                    <span className="font-mono font-semibold">
                      ₹{createdOrder?.expectedAmount ? (createdOrder.expectedAmount + (createdOrder.itemDetails.discountAmount || 0)).toFixed(2) : currentPrice.toFixed(2)}
                    </span>
                  </div>

                  {createdOrder?.itemDetails?.pagesCount && (
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>Academic Content Volume ({createdOrder.itemDetails.pagesCount} Pages)</span>
                      <span>Included</span>
                    </div>
                  )}

                  {createdOrder?.itemDetails?.visualOptions && createdOrder.itemDetails.visualOptions.length > 0 && (
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>High-Yield Visuals ({createdOrder.itemDetails.visualOptions.join(', ')})</span>
                      <span>Rendered</span>
                    </div>
                  )}

                  {appliedCoupon && createdOrder?.itemDetails?.discountAmount ? (
                    <div className="flex justify-between text-emerald-600 font-semibold text-[11px] bg-emerald-50 p-1.5 rounded-lg border border-emerald-200">
                      <span className="flex items-center gap-1">
                        <Tag className="w-3 h-3" /> Coupon ({appliedCoupon})
                      </span>
                      <span>-₹{createdOrder.itemDetails.discountAmount.toFixed(2)}</span>
                    </div>
                  ) : null}

                  <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-900 text-sm">Total Payable</span>
                      <span className="text-[10px] text-slate-500 ml-1.5">
                        (Razorpay ID: {createdOrder?.providerOrderId || 'Pending'})
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-extrabold text-blue-600 font-mono">
                        ₹{currentPrice.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        ({currentPaise} paise)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Coupon Input */}
                {!appliedCoupon ? (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Enter Promo Code (e.g. RXFIRST50)"
                        className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-mono uppercase"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
                    >
                      Apply
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between text-xs bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-emerald-800">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      {couponSuccess}
                    </span>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-rose-600 hover:text-rose-800 font-bold text-[11px] underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
                {couponError && <p className="text-[11px] text-rose-600">{couponError}</p>}

                {/* Razorpay Payment Method Selector */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Select Razorpay Payment Method
                  </label>

                  <div className="grid grid-cols-4 gap-2">
                    {/* UPI */}
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('upi')}
                      className={`p-3 rounded-xl border text-center transition flex flex-col items-center gap-1.5 cursor-pointer ${
                        selectedMethod === 'upi'
                          ? 'border-blue-600 bg-blue-50/50 text-blue-700 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                      <span className="text-xs font-bold">UPI / QR</span>
                    </button>

                    {/* Cards */}
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('card')}
                      className={`p-3 rounded-xl border text-center transition flex flex-col items-center gap-1.5 cursor-pointer ${
                        selectedMethod === 'card'
                          ? 'border-blue-600 bg-blue-50/50 text-blue-700 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span className="text-xs font-bold">Cards</span>
                    </button>

                    {/* Net Banking */}
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('netbanking')}
                      className={`p-3 rounded-xl border text-center transition flex flex-col items-center gap-1.5 cursor-pointer ${
                        selectedMethod === 'netbanking'
                          ? 'border-blue-600 bg-blue-50/50 text-blue-700 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                      }`}
                    >
                      <Building className="w-4 h-4" />
                      <span className="text-xs font-bold">Net Banking</span>
                    </button>

                    {/* RxCredits Wallet */}
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('rxcredits-wallet')}
                      className={`p-3 rounded-xl border text-center transition flex flex-col items-center gap-1.5 cursor-pointer ${
                        selectedMethod === 'rxcredits-wallet'
                          ? 'border-blue-600 bg-blue-50/50 text-blue-700 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                      }`}
                    >
                      <Wallet className="w-4 h-4" />
                      <span className="text-xs font-bold">RxCredits</span>
                    </button>
                  </div>

                  {/* Method Details Config */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    {selectedMethod === 'upi' && (
                      <div className="space-y-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setUpiSubOption('qr')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                              upiSubOption === 'qr'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-600 border border-slate-200'
                            }`}
                          >
                            Scan UPI QR
                          </button>
                          <button
                            type="button"
                            onClick={() => setUpiSubOption('intent')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                              upiSubOption === 'intent'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-600 border border-slate-200'
                            }`}
                          >
                            UPI Apps (GPay, PhonePe, Paytm)
                          </button>
                          <button
                            type="button"
                            onClick={() => setUpiSubOption('vpa')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                              upiSubOption === 'vpa'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-600 border border-slate-200'
                            }`}
                          >
                            UPI ID / VPA
                          </button>
                        </div>

                        {upiSubOption === 'qr' && (
                          <div className="flex items-center gap-4 bg-white p-3 rounded-lg border border-slate-200">
                            <div className="w-24 h-24 bg-slate-900 rounded-lg p-1.5 flex items-center justify-center shrink-0">
                              {/* Stylized QR Code */}
                              <div className="w-full h-full bg-white rounded flex flex-col items-center justify-center p-1 text-slate-900">
                                <QrCode className="w-16 h-16 text-slate-900" />
                              </div>
                            </div>
                            <div className="text-xs space-y-1">
                              <p className="font-bold text-slate-800">Dynamic Razorpay UPI QR</p>
                              <p className="text-slate-500 text-[11px]">
                                Scan using Google Pay, PhonePe, Paytm, BHIM, or any banking app.
                              </p>
                              <p className="text-[10px] text-blue-600 font-mono">
                                VPA: rxscholar.rzp@icici • Amount: ₹{currentPrice.toFixed(2)}
                              </p>
                            </div>
                          </div>
                        )}

                        {upiSubOption === 'intent' && (
                          <div className="grid grid-cols-4 gap-2">
                            {['Google Pay', 'PhonePe', 'Paytm', 'CRED / BHIM'].map((app) => (
                              <button
                                key={app}
                                type="button"
                                onClick={() => handleProceedPayment()}
                                className="p-2.5 bg-white border border-slate-200 rounded-lg text-center hover:border-blue-500 transition cursor-pointer"
                              >
                                <span className="text-xs font-bold text-slate-700 block">{app}</span>
                                <span className="text-[10px] text-slate-400">Instant Intent</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {upiSubOption === 'vpa' && (
                          <div className="space-y-1">
                            <label className="text-[11px] text-slate-500 font-medium">Enter UPI ID</label>
                            <input
                              type="text"
                              value={upiId}
                              onChange={(e) => setUpiId(e.target.value)}
                              className="w-full px-3 py-2 text-xs border border-slate-200 bg-white rounded-lg font-mono focus:ring-2 focus:ring-blue-500"
                              placeholder="username@oksbi"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {selectedMethod === 'card' && (
                      <div className="space-y-2 text-xs">
                        <div>
                          <label className="text-[11px] text-slate-500 font-medium">Card Number</label>
                          <input
                            type="text"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value)}
                            className="w-full px-3 py-1.5 border border-slate-200 bg-white rounded-lg font-mono"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-slate-500 font-medium">Expiry</label>
                            <input
                              type="text"
                              value={cardExpiry}
                              onChange={(e) => setCardExpiry(e.target.value)}
                              className="w-full px-3 py-1.5 border border-slate-200 bg-white rounded-lg font-mono"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-500 font-medium">CVV</label>
                            <input
                              type="password"
                              value={cardCvv}
                              onChange={(e) => setCardCvv(e.target.value)}
                              className="w-full px-3 py-1.5 border border-slate-200 bg-white rounded-lg font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedMethod === 'netbanking' && (
                      <div className="space-y-1 text-xs">
                        <label className="text-[11px] text-slate-500 font-medium">Select Bank</label>
                        <select
                          value={selectedBank}
                          onChange={(e) => setSelectedBank(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-200 bg-white rounded-lg text-xs"
                        >
                          <option>State Bank of India (SBI)</option>
                          <option>HDFC Bank</option>
                          <option>ICICI Bank</option>
                          <option>Axis Bank</option>
                          <option>Punjab National Bank (PNB)</option>
                          <option>Kotak Mahindra Bank</option>
                        </select>
                      </div>
                    )}

                    {selectedMethod === 'rxcredits-wallet' && (
                      <div className="flex items-center justify-between text-xs bg-white p-3 rounded-lg border border-slate-200">
                        <div>
                          <p className="font-bold text-slate-800">Available Wallet Balance</p>
                          <p className="text-slate-500 text-[11px]">
                            ₹{userWallet?.creditsBalance ?? 0} RxCredits
                          </p>
                        </div>
                        {(userWallet?.creditsBalance ?? 0) >= currentPrice ? (
                          <span className="text-emerald-600 font-bold flex items-center gap-1 text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Sufficient Balance
                          </span>
                        ) : (
                          <span className="text-rose-600 font-bold flex items-center gap-1 text-xs">
                            <AlertTriangle className="w-3.5 h-3.5" /> Insufficient Credits
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Android App Developer Bridge Section */}
                <div className="border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAndroidPayload(!showAndroidPayload)}
                    className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    {showAndroidPayload ? 'Hide Android SDK Payload' : 'View Android App Integration Payload (com.razorpay.Checkout)'}
                  </button>

                  {showAndroidPayload && (
                    <div className="mt-2 p-3 bg-slate-900 text-slate-200 rounded-xl text-[11px] font-mono space-y-2">
                      <div className="flex justify-between items-center text-slate-400">
                        <span>Android Native SDK Options</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              JSON.stringify(
                                {
                                  key: gatewayConfig?.keyId || 'rzp_test_rxscholar_2026',
                                  order_id: createdOrder?.providerOrderId,
                                  amount: currentPaise,
                                  currency: 'INR',
                                  name: 'RxScholar',
                                  description: displayTitle,
                                  prefill: {
                                    name: 'Alex Chen',
                                    email: 'alex.student@rxscholar.edu',
                                    contact: '+919876543210',
                                  },
                                  theme: { color: '#2563eb' },
                                },
                                null,
                                2
                              )
                            );
                            setCopiedPayload(true);
                            setTimeout(() => setCopiedPayload(false), 2000);
                          }}
                          className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedPayload ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          {copiedPayload ? 'Copied' : 'Copy JSON'}
                        </button>
                      </div>
                      <pre className="overflow-x-auto text-[10px] text-emerald-400 bg-slate-950 p-2 rounded">
                        {JSON.stringify(
                          {
                            bridgeAction: 'com.razorpay.Checkout.open',
                            key: gatewayConfig?.keyId || 'rzp_test_rxscholar_2026',
                            order_id: createdOrder?.providerOrderId,
                            amount: currentPaise,
                            currency: 'INR',
                            name: 'RxScholar',
                            description: displayTitle,
                            prefill: {
                              name: 'Alex Chen',
                              email: 'alex.student@rxscholar.edu',
                              contact: '+919876543210',
                            },
                            theme: { color: '#2563eb' },
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Primary Action Button */}
                <div className="pt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-400 text-xs">
                    <Lock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>256-bit TLS Encrypted</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleProceedPayment()}
                    className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm shadow-md hover:shadow-lg transition flex items-center gap-2 cursor-pointer"
                  >
                    <span>Pay ₹{currentPrice.toFixed(2)} via Razorpay</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Security Testing Drawer Toggle */}
                <div className="border-t border-slate-100 pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setShowSecurityTester(!showSecurityTester)}
                    className="text-[11px] text-slate-400 hover:text-slate-600 flex items-center justify-center gap-1 mx-auto cursor-pointer"
                  >
                    <Bug className="w-3 h-3" />
                    {showSecurityTester ? 'Hide Security Test Simulator' : 'Test Security Edge Cases (Tampered Signature / Spoofing)'}
                  </button>

                  {showSecurityTester && (
                    <div className="mt-3 p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-left text-xs space-y-2">
                      <p className="font-bold text-amber-900 text-[11px]">
                        Security Verification Test Harness:
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleProceedPayment('tampered_razorpay_signature')}
                          className="p-2 bg-white border border-rose-300 text-rose-700 rounded-lg hover:bg-rose-50 text-[11px] font-medium text-left cursor-pointer"
                        >
                          ❌ Test Forged Signature Attack
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProceedPayment('fake_success_response')}
                          className="p-2 bg-white border border-amber-300 text-amber-800 rounded-lg hover:bg-amber-50 text-[11px] font-medium text-left cursor-pointer"
                        >
                          ⚠️ Test Client Spoofing Attack
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProceedPayment('wrong_payment_amount')}
                          className="p-2 bg-white border border-indigo-300 text-indigo-700 rounded-lg hover:bg-indigo-50 text-[11px] font-medium text-left cursor-pointer"
                        >
                          🔍 Test Amount Mismatch
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProceedPayment('gateway_declined')}
                          className="p-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 text-[11px] font-medium text-left cursor-pointer"
                        >
                          🛑 Test Gateway Declined
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Phase 2: STRICT "VERIFYING YOUR PAYMENT WITH RAZORPAY..." SCREEN */}
        {phase === 'VERIFYING_PAYMENT' && (
          <div className="p-8 space-y-6 text-center">
            <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-blue-100 animate-ping opacity-25" />
              <div className="w-16 h-16 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
              <ShieldCheck className="w-8 h-8 text-blue-600 absolute" />
            </div>

            <div className="space-y-2">
              <h4 className="text-lg font-extrabold text-slate-900">
                Verifying Your Payment with Razorpay...
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Securely confirming transaction receipt with Razorpay gateway and validating cryptographic HMAC signatures.
              </p>
            </div>

            {/* Sequential progress step animation */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-left max-w-md mx-auto space-y-3">
              <div className="flex items-center gap-3 text-xs">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    verificationStepIndex >= 1 ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white animate-pulse'
                  }`}
                >
                  {verificationStepIndex >= 1 ? '✓' : '1'}
                </div>
                <span className={verificationStepIndex >= 1 ? 'text-emerald-700 font-medium' : 'text-slate-700 font-semibold'}>
                  Transmitting payment proof to RxScholar backend
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    verificationStepIndex >= 2
                      ? 'bg-emerald-600 text-white'
                      : verificationStepIndex === 1
                      ? 'bg-blue-600 text-white animate-pulse'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {verificationStepIndex >= 2 ? '✓' : '2'}
                </div>
                <span className={verificationStepIndex >= 2 ? 'text-emerald-700 font-medium' : 'text-slate-700'}>
                  Validating Razorpay HMAC-SHA256 signature with Key Secret
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    verificationStepIndex >= 3
                      ? 'bg-emerald-600 text-white'
                      : verificationStepIndex === 2
                      ? 'bg-blue-600 text-white animate-pulse'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {verificationStepIndex >= 3 ? '✓' : '3'}
                </div>
                <span className={verificationStepIndex >= 3 ? 'text-emerald-700 font-medium' : 'text-slate-700'}>
                  Reconciling captured amount (₹{currentPrice}) and issuing unlock token
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Please do not close or refresh this tab while cryptographic verification completes.
            </p>
          </div>
        )}

        {/* Phase 3: VERIFICATION SUCCESS (ONLY SHOWN AFTER STATUS === 'PAID') */}
        {phase === 'VERIFICATION_SUCCESS' && (
          <div className="p-6 space-y-5 animate-fade-in">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 bg-emerald-100 border border-emerald-200 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-lg font-extrabold text-slate-900">
                Payment Successful & Verified
              </h4>
              <p className="text-xs text-slate-500">
                Your payment was confirmed by Razorpay and cryptographically validated. Your resource is unlocked!
              </p>
            </div>

            {/* Official Tax / Verified Receipt */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-3 font-mono">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200 text-slate-700">
                <span className="font-bold">Official Receipt</span>
                <span className="text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-[10px] font-sans font-bold">
                  Status: PAID
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-600 text-[11px]">
                <div>
                  <span className="text-slate-400 block text-[10px]">Receipt No:</span>
                  <span className="font-bold text-slate-800">{verifiedOrder?.receiptNumber}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Razorpay Payment ID:</span>
                  <span className="font-bold text-slate-800">{verifiedOrder?.paymentId || verifiedOrder?.razorpayPaymentId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Razorpay Order ID:</span>
                  <span className="text-slate-800">{verifiedOrder?.providerOrderId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Amount Verified:</span>
                  <span className="font-bold text-blue-700">₹{verifiedOrder?.verifiedAmount?.toFixed(2)} INR</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-400 font-sans">
                <span>Verified by Razorpay Gateway</span>
                <span>{new Date(verifiedOrder?.verifiedAt || Date.now()).toLocaleTimeString()}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md transition cursor-pointer"
              >
                Continue to Unlocked Resource
              </button>
            </div>
          </div>
        )}

        {/* Phase 4: VERIFICATION FAILED */}
        {phase === 'VERIFICATION_FAILED' && (
          <div className="p-6 space-y-5 animate-fade-in">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 bg-rose-100 border border-rose-200 text-rose-600 rounded-full flex items-center justify-center mx-auto">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h4 className="text-lg font-extrabold text-slate-900">
                {verificationError?.title || 'Payment Verification Failed'}
              </h4>
              <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                {verificationError?.message}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2 text-slate-600">
              <p className="font-bold text-slate-800">Why was this rejected?</p>
              <ul className="list-disc list-inside space-y-1 text-slate-500 text-[11px]">
                <li>Cryptographic HMAC signatures did not match Razorpay credentials.</li>
                <li>Or the transaction was cancelled/declined by the card/UPI issuing bank.</li>
                <li>No features or subscriptions have been unlocked.</li>
              </ul>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setPhase('ORDER_PREVIEW')}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Try Again with Razorpay
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Phase 5: VERIFICATION PENDING */}
        {phase === 'VERIFICATION_PENDING' && (
          <div className="p-6 space-y-5 text-center">
            <div className="w-14 h-14 bg-amber-100 border border-amber-200 text-amber-600 rounded-full flex items-center justify-center mx-auto">
              <Clock className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h4 className="text-lg font-extrabold text-slate-900">
                Payment Verification Pending
              </h4>
              <p className="text-xs text-slate-500">
                Your payment was received, but the bank settlement status has not yet confirmed `PAID`.
              </p>
            </div>

            <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-xs text-amber-800">
              Order ID: <span className="font-mono font-bold">{createdOrder?.id}</span> • Attempt #{pollingAttempt}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleRecheckStatus}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 animate-spin" />
                Check Status Again
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
