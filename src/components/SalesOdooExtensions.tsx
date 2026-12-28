import { useMemo } from 'react';
import { ArrowRight, CheckCircle2, FileText, Receipt, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../lib/domain';
import { computeSalesOrderSummary } from '../lib/odooSuite';
import type { SalesOrder } from '../types/crm';

interface SalesOdooExtensionsProps {
  salesOrders: SalesOrder[];
  onOpenCrm: () => void;
  onOpenCrmForecast: () => void;
}

export function SalesOdooExtensions({
  salesOrders,
  onOpenCrm,
  onOpenCrmForecast,
}: SalesOdooExtensionsProps) {
  const summary = useMemo(() => computeSalesOrderSummary(salesOrders), [salesOrders]);

  return (
    <div className="space-y-3 mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E5E5E2] rounded-xl px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0A0A0A]">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#687080] mr-1">
            Sales Suite
          </span>
          <button
            type="button"
            onClick={onOpenCrm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FFF8D6] text-[#0A0A0A] hover:bg-[#FECD04]/50 transition-colors"
          >
            CRM Pipeline
            <ArrowRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onOpenCrmForecast}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F7F7F5] text-[#525866] hover:text-[#0A0A0A] transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Revenue Forecast
          </button>
        </div>
        <span className="text-[11px] font-mono text-[#525866]">
          Quote → Order Conversion:{' '}
          <strong className="text-[#15803D]">{summary.conversionRatePercent}%</strong>
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#687080]">
            <span>Quotations</span>
            <FileText className="w-3.5 h-3.5" />
          </div>
          <p className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.quotationCount}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">{formatCurrency(summary.quotationValue)}</p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#687080]">
            <span>Confirmed Orders</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
          </div>
          <p className="mt-1 font-display text-xl font-semibold text-[#15803D] tabular-nums">
            {summary.confirmedCount}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">{formatCurrency(summary.confirmedValue)}</p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#687080]">
            <span>Invoiced</span>
            <Receipt className="w-3.5 h-3.5 text-[#0369A1]" />
          </div>
          <p className="mt-1 font-display text-xl font-semibold text-[#0369A1] tabular-nums">
            {summary.invoicedCount}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">{formatCurrency(summary.invoicedValue)}</p>
        </div>

        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#687080]">
            <span>Conversion Rate</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#B45309]" />
          </div>
          <p className="mt-1 font-display text-xl font-semibold text-[#0A0A0A] tabular-nums">
            {summary.conversionRatePercent}%
          </p>
          <p className="text-xs text-[#687080] mt-0.5">Quotations turned into orders</p>
        </div>
      </div>
    </div>
  );
}
