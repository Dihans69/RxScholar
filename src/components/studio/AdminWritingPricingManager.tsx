import React, { useState } from 'react';
import {
  Sliders,
  DollarSign,
  Crown,
  Tag,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';
import {
  StudioPricingConfig,
  MembershipPlan,
  CouponCode,
  PaymentTransaction,
} from '../../types/writingStudioTypes';
import { StudioService } from '../../services/studioService';

interface AdminWritingPricingManagerProps {
  pricingConfig: StudioPricingConfig;
  membershipPlans: MembershipPlan[];
  transactions: PaymentTransaction[];
  onSavePricingConfig: (config: StudioPricingConfig) => void;
  onSaveMembershipPlans: (plans: MembershipPlan[]) => void;
}

export const AdminWritingPricingManager: React.FC<AdminWritingPricingManagerProps> = ({
  pricingConfig,
  membershipPlans,
  transactions,
  onSavePricingConfig,
  onSaveMembershipPlans,
}) => {
  const [config, setConfig] = useState<StudioPricingConfig>(pricingConfig);
  const [plans, setPlans] = useState<MembershipPlan[]>(membershipPlans);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  // New Coupon Form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponDiscount, setNewCouponDiscount] = useState<number>(20);
  const [newCouponMaxINR, setNewCouponMaxINR] = useState<number>(50);

  const totalRevenueINR = transactions.reduce((acc, t) => acc + (t.amountINR || 0), 0);

  const handleSaveAll = () => {
    StudioService.savePricingConfig(config);
    StudioService.saveMembershipPlans(plans);
    onSavePricingConfig(config);
    onSaveMembershipPlans(plans);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleAddCoupon = () => {
    if (!newCouponCode.trim()) return;
    const newCoupon = {
      code: newCouponCode.trim().toUpperCase(),
      discountPercent: newCouponDiscount,
      maxDiscountINR: newCouponMaxINR,
      expiresAt: new Date(Date.now() + 90 * 86400_000).toISOString(),
      isActive: true,
      timesUsed: 0,
    };
    const updatedCoupons = [...config.coupons, newCoupon];
    setConfig({ ...config, coupons: updatedCoupons });
    setNewCouponCode('');
  };

  const handleDeleteCoupon = (code: string) => {
    const updated = config.coupons.filter((c) => c.code !== code);
    setConfig({ ...config, coupons: updated });
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white p-6 rounded-2xl border border-slate-700 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider mb-1">
            <Sliders className="w-4 h-4" />
            <span>Studio Commercial & Pricing Engine</span>
          </div>
          <h2 className="text-xl font-bold text-white font-serif">
            Dynamic Pricing & Membership Administration
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Configure per-page rates, visual add-on fees, AI feature surcharges, and manage student promo coupons.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveAll}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer self-start md:self-auto"
        >
          {savedSuccess ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>{savedSuccess ? 'Configuration Saved!' : 'Save Pricing Changes'}</span>
        </button>
      </div>

      {/* Revenue Snapshot Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Total Studio Revenue
          </span>
          <div className="text-2xl font-bold text-slate-900 font-serif mt-1">
            ₹{totalRevenueINR.toFixed(2)} INR
          </div>
          <span className="text-[10px] text-emerald-600 font-semibold mt-1 block">
            Across {transactions.length} verified transactions
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Base Page Rate
          </span>
          <div className="text-2xl font-bold text-blue-600 font-serif mt-1">
            ₹{config.basePricePerPage}/Page
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            Slide Rate: ₹{config.basePricePerSlide}/Slide
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Active Promo Coupons
          </span>
          <div className="text-2xl font-bold text-purple-600 font-serif mt-1">
            {config.coupons.filter((c) => c.isActive).length} Coupons
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            Discounting student workloads
          </span>
        </div>
      </div>

      {/* Two Column Config Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Base & Visual Pricing */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b pb-2">
            Base Rates & Visual Add-ons (INR)
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Base Price per Page (INR)
              </label>
              <input
                type="number"
                value={config.basePricePerPage}
                onChange={(e) => setConfig({ ...config, basePricePerPage: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Base Price per Slide (INR)
              </label>
              <input
                type="number"
                value={config.basePricePerSlide}
                onChange={(e) => setConfig({ ...config, basePricePerSlide: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Visual Asset Add-on Pricing (INR)
            </span>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Diagrams / Flowcharts</label>
                <input
                  type="number"
                  value={config.visualPricing.diagrams}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      visualPricing: { ...config.visualPricing, diagrams: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Comparative Tables</label>
                <input
                  type="number"
                  value={config.visualPricing.tables}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      visualPricing: { ...config.visualPricing, tables: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1">3D Chemical Molecules</label>
                <input
                  type="number"
                  value={config.visualPricing.molecules}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      visualPricing: { ...config.visualPricing, molecules: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Assay & Data Charts</label>
                <input
                  type="number"
                  value={config.visualPricing.charts}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      visualPricing: { ...config.visualPricing, charts: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Coupons & Promo Codes Manager */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider border-b pb-2">
            Promo Coupons Manager
          </h3>

          {/* Add Coupon */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
            <span className="text-[11px] font-bold text-slate-700 block">Create New Coupon</span>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value)}
                placeholder="CODE"
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg uppercase"
              />
              <input
                type="number"
                value={newCouponDiscount}
                onChange={(e) => setNewCouponDiscount(Number(e.target.value))}
                placeholder="% Off"
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={handleAddCoupon}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>

          {/* Coupons List */}
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {config.coupons.map((c) => (
              <div
                key={c.code}
                className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900 font-mono">{c.code}</span>
                  <span className="text-[11px] text-emerald-600 font-semibold ml-2">
                    {c.discountPercent}% OFF (Max ₹{c.maxDiscountINR})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCoupon(c.code)}
                  className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
