import { useEffect, useState } from "react";
import { Receipt, CreditCard, FileCheck2 } from "lucide-react";
import type { BillingSettings } from "../settingsApi";
import SaveStatus, { useSettingsSave } from "../SaveStatus";

export default function BillingPrescriptionTab({
  initial,
  onSaved,
}: {
  initial: BillingSettings;
  onSaved: (data: BillingSettings) => void;
}) {
  const [billing, setBilling] = useState<BillingSettings>(initial);
  const { state, save } = useSettingsSave<BillingSettings>(
    "billing",
    "Billing & Print templates saved!",
    onSaved,
  );

  useEffect(() => setBilling(initial), [initial]);

  const inputCls =
    "w-full bg-[#f8fafb] border border-[#e2e8ed] rounded-[10px] px-3.5 py-2.5 text-xs text-[#1a2632] focus:outline-none focus:border-[#3a9898] focus:ring-1 focus:ring-[#3a9898]/20 transition-all";
  const labelCls = "block text-[11.5px] font-semibold text-[#5a6a76] mb-1.5";

  return (
    <div className="space-y-6">
      {/* Invoice & Sequence Numbers */}
      <div className="border border-[#e8edf2] rounded-xl p-5 space-y-4">
        <h3 className="text-xs font-bold text-[#8b9bae] uppercase tracking-wider flex items-center gap-1.5">
          <Receipt size={14} className="text-[#3a9898]" /> Invoice &
          Prescription Sequence Formats
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Invoice Prefix</label>
            <input
              type="text"
              className={inputCls}
              value={billing.invoicePrefix}
              onChange={(e) =>
                setBilling({ ...billing, invoicePrefix: e.target.value })
              }
            />
          </div>
          <div>
            <label className={labelCls}>Next Invoice Counter Number</label>
            <input
              type="text"
              className={inputCls}
              value={billing.nextInvoiceNo}
              onChange={(e) =>
                setBilling({ ...billing, nextInvoiceNo: e.target.value })
              }
            />
            <p className="text-[10.5px] text-[#8b9bae] mt-1">
              Next bill: {billing.invoicePrefix}
              {String(parseInt(billing.nextInvoiceNo, 10) || 1).padStart(4, "0")}
            </p>
          </div>
          <div>
            <label className={labelCls}>Prescription Serial Prefix</label>
            <input
              type="text"
              className={inputCls}
              value={billing.prescriptionPrefix}
              onChange={(e) =>
                setBilling({ ...billing, prescriptionPrefix: e.target.value })
              }
            />
          </div>
          <div>
            <label className={labelCls}>Next Prescription Counter</label>
            <input
              type="text"
              className={inputCls}
              value={billing.nextPrescriptionNo}
              onChange={(e) =>
                setBilling({ ...billing, nextPrescriptionNo: e.target.value })
              }
            />
          </div>
        </div>
      </div>

      {/* Payment Methods Config */}
      <div className="border border-[#e8edf2] rounded-xl p-5 space-y-4">
        <h3 className="text-xs font-bold text-[#8b9bae] uppercase tracking-wider flex items-center gap-1.5">
          <CreditCard size={14} className="text-[#3a9898]" /> Allowed Payment
          Modes at Billing Counter
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { id: "cash", label: "Cash" },
            { id: "upi", label: "UPI / GPay / PhonePe" },
            { id: "card", label: "Credit/Debit Card" },
            { id: "insurance", label: "Insurance / TPA Claim" },
          ].map((mode) => {
            const isChecked =
              billing.paymentModes[mode.id as keyof BillingSettings["paymentModes"]];
            return (
              <label
                key={mode.id}
                className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                  isChecked
                    ? "border-[#3a9898] bg-[#eaf6f5] text-[#1a2632]"
                    : "border-[#e2e8ed] bg-[#f8fafb] text-[#8b9bae]"
                }`}
              >
                <span className="text-xs font-bold">{mode.label}</span>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) =>
                    setBilling({
                      ...billing,
                      paymentModes: {
                        ...billing.paymentModes,
                        [mode.id]: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-[#3a9898]"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Consultation Bill (Invoice) */}
      <div className="border border-[#e8edf2] rounded-xl p-5 space-y-4">
        <h3 className="text-xs font-bold text-[#8b9bae] uppercase tracking-wider flex items-center gap-1.5">
          <Receipt size={14} className="text-[#3a9898]" /> Consultation Bill
          Print & Tax
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>GST on Medicines (%)</label>
            <input
              type="number"
              min={0}
              max={28}
              step="0.01"
              className={inputCls}
              value={billing.medicineTaxPercent}
              onChange={(e) =>
                setBilling({ ...billing, medicineTaxPercent: e.target.value })
              }
            />
            <p className="text-[10.5px] text-[#8b9bae] mt-1">
              0 = no tax added on bills. Consultation fees are not taxed.
            </p>
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>Invoice Footer Note</label>
            <textarea
              rows={2}
              className={`${inputCls} resize-none`}
              placeholder="e.g. Medicines once dispensed will not be taken back."
              value={billing.invoiceFooterNote}
              onChange={(e) =>
                setBilling({ ...billing, invoiceFooterNote: e.target.value })
              }
            />
          </div>
        </div>
      </div>

      {/* Prescription Print Customization */}
      <div className="border border-[#e8edf2] rounded-xl p-5 space-y-4">
        <h3 className="text-xs font-bold text-[#8b9bae] uppercase tracking-wider flex items-center gap-1.5">
          <FileCheck2 size={14} className="text-[#3a9898]" /> Prescription
          Header & Print Layout
        </h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#f8fafb] border border-[#e8edf2]">
            <div>
              <span className="text-xs font-bold text-[#1a2632] block">
                Print Hospital Header Logo
              </span>
              <span className="text-[11px] text-[#8b9bae]">
                Display uploaded logo on printable doctor prescriptions
              </span>
            </div>
            <input
              type="checkbox"
              checked={billing.showClinicLogoOnRx}
              onChange={(e) =>
                setBilling({ ...billing, showClinicLogoOnRx: e.target.checked })
              }
              className="w-4 h-4 accent-[#3a9898]"
            />
          </div>

          <div>
            <label className={labelCls}>
              Prescription Footer Advice / Note
            </label>
            <textarea
              rows={3}
              className={`${inputCls} resize-none`}
              value={billing.rxFooterNote}
              onChange={(e) =>
                setBilling({ ...billing, rxFooterNote: e.target.value })
              }
            />
          </div>
        </div>
      </div>

      {/* Save Action */}
      <SaveStatus
        state={state}
        label="Save Billing Config"
        onSave={() =>
          save({ ...billing, medicineTaxPercent: Number(billing.medicineTaxPercent) || 0 })
        }
      />
    </div>
  );
}
