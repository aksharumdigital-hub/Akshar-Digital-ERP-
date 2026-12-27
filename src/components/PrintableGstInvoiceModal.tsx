import { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { AksharLogo } from './AksharLogo';
import { computeGstInvoiceBreakdown, isOrderStockDeducted } from '../lib/effezientOps';
import type { SalesOrder } from '../types/crm';

interface PrintableGstInvoiceModalProps {
  order: SalesOrder | null;
  onClose: () => void;
}

const COMPANY_PROFILE_STORAGE_KEY = 'akshar_gst_company_profile_v1';

interface CompanyProfile {
  legalName: string;
  gstin: string;
  address: string;
  phone: string;
  email: string;
}

const DEFAULT_PROFILE: CompanyProfile = {
  legalName: 'Akshar Group of Companies',
  gstin: '24AAAAA0000A1Z5',
  address: 'Surat, Gujarat, India',
  phone: '',
  email: 'aksharumdigital@gmail.com',
};

function loadCompanyProfile(): CompanyProfile {
  try {
    const raw = window.localStorage.getItem(COMPANY_PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<CompanyProfile>;
    return {
      legalName: parsed.legalName || DEFAULT_PROFILE.legalName,
      gstin: parsed.gstin || DEFAULT_PROFILE.gstin,
      address: parsed.address || DEFAULT_PROFILE.address,
      phone: parsed.phone || '',
      email: parsed.email || DEFAULT_PROFILE.email,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function PrintableGstInvoiceModal({ order, onClose }: PrintableGstInvoiceModalProps) {
  const [profile, setProfile] = useState<CompanyProfile>(DEFAULT_PROFILE);
  const [editingHeader, setEditingHeader] = useState(false);

  useEffect(() => {
    setProfile(loadCompanyProfile());
  }, []);

  useEffect(() => {
    if (!order) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [order, onClose]);

  if (!order) return null;

  const breakdown = computeGstInvoiceBreakdown(order);
  const fmt = (val: number) =>
    `${order.currency === 'INR' ? '₹' : `${order.currency} `}${val.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const saveProfile = () => {
    try {
      window.localStorage.setItem(COMPANY_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
    setEditingHeader(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Printable GST Invoice ${order.orderNumber}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="akshar-print-area bg-white border border-[#E5E5E2] rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Toolbar (hidden in print) */}
        <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-3 px-6 py-3.5 border-b border-[#E5E5E2] bg-[#FAF9F7]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#0A0A0A]">Tax Invoice Preview</span>
            <span className="font-mono text-xs text-[#687080]">{order.orderNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditingHeader((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#D4D4CF] rounded-lg hover:border-[#0A0A0A]"
            >
              {editingHeader ? 'Done editing' : 'Edit GSTIN'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-lg hover:bg-[#222222]"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="p-1.5 text-[#525252] hover:text-[#0A0A0A] rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Editable seller details (hidden in print) */}
        {editingHeader && (
          <div className="no-print px-6 py-4 bg-[#FFFBEB] border-b border-[#FCD34D] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-[#525252] mb-1">Company Legal Name</label>
              <input
                value={profile.legalName}
                onChange={(e) => setProfile({ ...profile, legalName: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4CF] rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-[#525252] mb-1">GSTIN</label>
              <input
                value={profile.gstin}
                onChange={(e) => setProfile({ ...profile, gstin: e.target.value.toUpperCase() })}
                className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4CF] rounded-md font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-[#525252] mb-1">Registered Address</label>
              <input
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4CF] rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-[#525252] mb-1">Email</label>
              <input
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4CF] rounded-md"
              />
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="flex-1">
                <label className="block font-medium text-[#525252] mb-1">Phone</label>
                <input
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4CF] rounded-md font-mono"
                />
              </div>
              <button
                type="button"
                onClick={saveProfile}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md"
              >
                Save
              </button>
            </div>
          </div>
        )}

        {/* Printable Invoice Canvas */}
        <div className="p-8 space-y-6 text-[#0A0A0A]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b-2 border-[#0A0A0A] pb-6">
            <div className="space-y-1.5">
              <AksharLogo variant="light" className="w-[140px] h-[42px]" />
              <p className="text-sm font-semibold text-[#0A0A0A]">{profile.legalName}</p>
              <p className="text-xs text-[#525252]">{profile.address}</p>
              <p className="text-xs font-mono text-[#0A0A0A]">GSTIN: {profile.gstin}</p>
              {(profile.email || profile.phone) && (
                <p className="text-xs text-[#525252]">
                  {profile.email}
                  {profile.phone ? ` · ${profile.phone}` : ''}
                </p>
              )}
            </div>
            <div className="sm:text-right space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#8A6D00]">
                Tax Invoice / Sales Order
              </p>
              <p className="font-mono text-xl font-bold text-[#0A0A0A]">{order.orderNumber}</p>
              <p className="text-xs text-[#525252] capitalize">Status: {order.status}</p>
              <p className="text-xs text-[#525252] font-mono tabular-nums">
                Valid Until: {order.validUntil || '—'}
              </p>
              {isOrderStockDeducted(order) && (
                <p className="text-[11px] font-semibold text-[#15803D]">Inventory Stock Dispatched</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg p-4 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#687080]">Bill To</p>
              <p className="text-sm font-semibold text-[#0A0A0A]">{order.clientName}</p>
              {order.clientEmail && <p className="text-[#525252]">{order.clientEmail}</p>}
            </div>
            <div className="bg-[#FAF9F7] border border-[#E5E5E2] rounded-lg p-4 space-y-1 sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#687080]">Currency &amp; Tax</p>
              <p className="text-sm font-semibold text-[#0A0A0A]">{order.currency}</p>
              <p className="text-[#525252] tabular-nums">
                GST {breakdown.taxPercent}% (CGST {breakdown.cgstPercent}% + SGST {breakdown.sgstPercent}%)
              </p>
            </div>
          </div>

          <div className="border border-[#E5E5E2] rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0A0A0A] text-white">
                  <th className="py-2.5 px-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">Description / SKU</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Qty</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Rate</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE8]">
                {(order.lineItems || []).map((line, idx) => {
                  const amt = Math.max(0, (line.quantity || 0) * (line.unitPrice || 0));
                  return (
                    <tr key={line.id || idx}>
                      <td className="py-2.5 px-3 font-mono text-[#687080]">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-medium text-[#0A0A0A]">{line.description}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{line.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmt(line.unitPrice)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">{fmt(amt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row justify-between gap-6 items-start">
            <div className="text-xs text-[#525252] max-w-sm space-y-1.5">
              <p className="font-semibold text-[#0A0A0A]">Terms &amp; Notes</p>
              <p>Payment due within 14 days of invoice date unless agreed otherwise.</p>
              {order.notes && (
                <p className="whitespace-pre-wrap text-[11px] bg-[#FAF9F7] border border-[#E5E5E2] rounded p-2">
                  {order.notes}
                </p>
              )}
            </div>

            <div className="w-full sm:w-72 border border-[#E5E5E2] rounded-lg overflow-hidden text-xs">
              <div className="flex justify-between px-4 py-2 border-b border-[#ECECE8]">
                <span className="text-[#525252]">Subtotal</span>
                <span className="font-mono tabular-nums">{fmt(breakdown.subtotal)}</span>
              </div>
              {breakdown.discountAmount > 0 && (
                <div className="flex justify-between px-4 py-2 border-b border-[#ECECE8] text-[#15803D]">
                  <span>Discount ({breakdown.discountPercent}%)</span>
                  <span className="font-mono tabular-nums">-{fmt(breakdown.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between px-4 py-2 border-b border-[#ECECE8]">
                <span className="text-[#525252]">Taxable Value</span>
                <span className="font-mono tabular-nums">{fmt(breakdown.taxableAmount)}</span>
              </div>
              <div className="flex justify-between px-4 py-2 border-b border-[#ECECE8]">
                <span className="text-[#525252]">CGST ({breakdown.cgstPercent}%)</span>
                <span className="font-mono tabular-nums">{fmt(breakdown.cgstAmount)}</span>
              </div>
              <div className="flex justify-between px-4 py-2 border-b border-[#ECECE8]">
                <span className="text-[#525252]">SGST ({breakdown.sgstPercent}%)</span>
                <span className="font-mono tabular-nums">{fmt(breakdown.sgstAmount)}</span>
              </div>
              <div className="flex justify-between px-4 py-3 bg-[#0A0A0A] text-[#FECD04] font-bold text-sm">
                <span>Grand Total</span>
                <span className="font-mono tabular-nums">{fmt(breakdown.grandTotal)}</span>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-[#E5E5E2] flex items-end justify-between text-xs text-[#687080]">
            <span>Computer-generated GST Tax Invoice · {profile.legalName}</span>
            <div className="text-right">
              <div className="h-10 border-b border-[#0A0A0A] w-44 mb-1" />
              <span className="font-semibold text-[#0A0A0A]">Authorized Signatory</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
