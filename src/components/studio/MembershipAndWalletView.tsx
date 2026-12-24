import React, { useState } from 'react';
import {
  Crown,
  Wallet,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  QrCode,
  FileText,
  Clock,
  Zap,
} from 'lucide-react';
import {
  MembershipPlan,
  UserStudioWallet,
  PaymentTransaction,
} from '../../types/writingStudioTypes';
import { StudioService } from '../../services/studioService';
import { PaymentCheckoutModal } from './PaymentCheckoutModal';

interface MembershipAndWalletViewProps {
  membershipPlans: MembershipPlan[];
  userWallet: UserStudioWallet;
  transactions: PaymentTransaction[];
  onUpdateWallet: (wallet: UserStudioWallet) => void;
}

export const MembershipAndWalletView: React.FC<MembershipAndWalletViewProps> = ({
  membershipPlans,
  userWallet,
  transactions,
  onUpdateWallet,
}) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [topUpAmount, setTopUpAmount] = useState<number>(250);

  // Modal state
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [checkoutProps, setCheckoutProps] = useState<{
    title: string;
    description: string;
    productType: 'membership-subscription' | 'rxcredits-wallet';
    amountINR: number;
    planId?: string;
    onSuccessCallback?: () => void;
  } | null>(null);

  const handleUpgradePlan = (plan: MembershipPlan) => {
    const price = billingCycle === 'monthly' ? plan.monthlyPriceINR : plan.annualPriceINR;
    setCheckoutProps({
      title: `${plan.name} (${billingCycle === 'monthly' ? 'Monthly' : 'Annual'} Subscription)`,
      description: `Access up to ${plan.documentsPerMonth} synthesized documents/month with premium clinical features.`,
      productType: 'membership-subscription',
      amountINR: price,
      planId: plan.id,
      onSuccessCallback: () => {
        const updatedWallet: UserStudioWallet = {
          ...userWallet,
          activePlan: plan.id,
          maxMonthlyQuota: plan.documentsPerMonth,
        };
        StudioService.saveUserWallet(updatedWallet);
        onUpdateWallet(updatedWallet);
      },
    });
    setCheckoutModalOpen(true);
  };

  const handleTopUpCredits = () => {
    const bonus = topUpAmount >= 500 ? (topUpAmount >= 1000 ? 150 : 50) : 0;
    setCheckoutProps({
      title: `RxCredits Wallet Top-Up (₹${topUpAmount}${bonus > 0 ? ` + ₹${bonus} Bonus` : ''})`,
      description: `Add ₹${topUpAmount + bonus} credits to your RxScholar wallet balance for instant document generation.`,
      productType: 'rxcredits-wallet',
      amountINR: topUpAmount,
      onSuccessCallback: () => {
        const updatedWallet: UserStudioWallet = {
          ...userWallet,
          creditsBalance: userWallet.creditsBalance + topUpAmount + bonus,
        };
        StudioService.saveUserWallet(updatedWallet);
        onUpdateWallet(updatedWallet);
      },
    });
    setCheckoutModalOpen(true);
  };

  return (
    <div className="space-y-8 animate-fade-in pb-12 max-w-6xl mx-auto">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-8 rounded-3xl border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
            <Crown className="w-4 h-4" />
            <span>Membership & Transparent Studio Wallet</span>
          </div>
          <h2 className="text-2xl font-bold text-white font-serif">
            Student & Researcher Memberships
          </h2>
          <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
            Unlimited AI document synthesis, research assistance, and high-speed clinical exports with zero hidden fees.
          </p>
        </div>

        {/* Current Wallet Card */}
        <div className="bg-slate-800/80 backdrop-blur-sm p-4 rounded-2xl border border-slate-700/80 min-w-[240px] space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Available RxCredits</span>
            <Wallet className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">
            ₹{userWallet.creditsBalance.toFixed(2)}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1 border-t border-slate-700">
            <span>Active Plan:</span>
            <span className="capitalize font-bold text-emerald-400">{userWallet.activePlan}</span>
          </div>
        </div>
      </div>

      {/* Plan Billing Switcher */}
      <div className="flex flex-col items-center gap-4">
        <div className="flex p-1 bg-slate-100 rounded-2xl max-w-xs border border-slate-200">
          <button
            onClick={() => setBillingCycle('monthly')}
            className={`px-5 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              billingCycle === 'monthly'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly Billing
          </button>
          <button
            onClick={() => setBillingCycle('annual')}
            className={`px-5 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              billingCycle === 'annual'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Annual (Save 20%)</span>
          </button>
        </div>
      </div>

      {/* Membership Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {membershipPlans.map((plan) => {
          const isCurrent = userWallet.activePlan === plan.id;
          const price = billingCycle === 'monthly' ? plan.monthlyPriceINR : plan.annualPriceINR;

          return (
            <div
              key={plan.id}
              className={`bg-white rounded-3xl p-6 border transition flex flex-col justify-between space-y-6 relative ${
                plan.isPopular
                  ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-lg'
                  : 'border-slate-200 shadow-xs'
              }`}
            >
              {plan.isPopular && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-[10px] uppercase font-bold tracking-widest px-3 py-0.5 rounded-full shadow-xs">
                  Most Popular
                </span>
              )}

              <div className="space-y-4">
                <div>
                  <h3 className="font-bold text-lg text-slate-900 font-serif">{plan.name}</h3>
                  <p className="text-xs text-slate-500 mt-1">{plan.tagline || plan.badge}</p>
                </div>

                <div className="pt-2">
                  <div className="text-3xl font-bold text-slate-900 font-serif">
                    ₹{price}
                    <span className="text-xs font-normal text-slate-500">
                      /{billingCycle === 'monthly' ? 'mo' : 'yr'}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {plan.documentsPerMonth === 9999 ? 'Unlimited Documents' : `${plan.documentsPerMonth} Documents/Month`}
                  </span>
                </div>

                {/* Features list */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  {plan.features.map((feat, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                disabled={isCurrent}
                onClick={() => handleUpgradePlan(plan)}
                className={`w-full py-2.5 rounded-xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 ${
                  isCurrent
                    ? 'bg-slate-100 text-slate-400 cursor-default'
                    : plan.isPopular
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {isCurrent ? (
                  <span>Active Plan</span>
                ) : (
                  <>
                    <span>Choose {plan.name}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Top Up RxCredits & Transaction History */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Top Up RxCredits */}
        <div className="md:col-span-5 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm font-serif">
            <Zap className="w-4 h-4 text-amber-500" />
            <span>Top-up RxCredits Wallet</span>
          </div>
          <p className="text-xs text-slate-500">
            Pay-as-you-go credit balance for on-demand document and slide synthesis.
          </p>

          <div className="grid grid-cols-3 gap-2">
            {[100, 250, 500].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setTopUpAmount(amt)}
                className={`p-3 rounded-xl border text-center transition cursor-pointer ${
                  topUpAmount === amt
                    ? 'border-blue-600 bg-blue-50/50 text-blue-700 font-bold ring-1 ring-blue-500/30'
                    : 'border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="text-sm font-bold font-serif">₹{amt}</div>
                {amt === 500 && (
                  <span className="text-[9px] text-emerald-600 font-bold block">+₹50 Free</span>
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleTopUpCredits}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            <span>Top-up ₹{topUpAmount} via UPI / Card</span>
          </button>
        </div>

        {/* Transaction History */}
        <div className="md:col-span-7 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm font-serif">
              Recent Studio Receipts & Transactions
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              {transactions.length} Records
            </span>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs">
            {transactions.slice(0, 6).map((t) => (
              <div
                key={t.id}
                className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 truncate">
                    {t.documentTitle || 'Subscription / Top-up'}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                    {t.receiptNumber} • {new Date(t.createdAt).toLocaleDateString()}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-bold text-slate-900 font-serif">
                    ₹{t.amountINR.toFixed(2)}
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                    Verified
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Secure Payment Checkout & Verification Modal */}
      {checkoutModalOpen && checkoutProps && (
        <PaymentCheckoutModal
          isOpen={checkoutModalOpen}
          onClose={() => setCheckoutModalOpen(false)}
          title={checkoutProps.title}
          description={checkoutProps.description}
          productType={checkoutProps.productType}
          amountINR={checkoutProps.amountINR}
          onSuccess={() => {
            checkoutProps.onSuccessCallback?.();
            setCheckoutModalOpen(false);
          }}
          onWalletUpdate={onUpdateWallet}
        />
      )}
    </div>
  );
};
