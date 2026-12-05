import React, { useEffect, useState } from 'react';
import { X, Minus, Plus, Trash2, Check, Copy, BookmarkPlus, ArrowRight } from 'lucide-react';
import { CartItem, ConfirmedOrder, PartyBrief } from '../types/party';
import { PARTY_TYPE_LABELS } from '../data/catalog';

interface BagDrawerProps {
  isOpen: boolean;
  initialStep?: 'bag' | 'checkout';
  onClose: () => void;
  cart: CartItem[];
  brief: PartyBrief;
  onUpdateQty: (productId: string, qty: number) => void;
  onClearCart: () => void;
  onAskAgentTrim: () => void;
  onSavePlan: (title: string) => void;
  confirmedOrder: ConfirmedOrder | null;
  onPlaceOrder: (details: {
    hostName: string;
    eventDate: string;
    fulfillmentMethod: 'delivery' | 'pickup';
    deliveryAddress: string;
    specialInstructions: string;
  }) => void;
  onResetOrder: () => void;
}

export const BagDrawer: React.FC<BagDrawerProps> = ({
  isOpen,
  initialStep = 'bag',
  onClose,
  cart,
  brief,
  onUpdateQty,
  onClearCart,
  onAskAgentTrim,
  onSavePlan,
  confirmedOrder,
  onPlaceOrder,
  onResetOrder,
}) => {
  const [step, setStep] = useState<'bag' | 'checkout'>(initialStep);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [hostName, setHostName] = useState(brief.hostName);
  const [eventDate, setEventDate] = useState(brief.eventDate);
  const [fulfillmentMethod, setFulfillmentMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('418 Mercer St, Apt 4B, New York, NY 10013');
  const [specialInstructions, setSpecialInstructions] = useState(brief.specialRequests);

  useEffect(() => {
    if (isOpen) {
      setStep(initialStep);
      setSpecialInstructions(brief.specialRequests);
      setHostName(brief.hostName);
      setEventDate(brief.eventDate);
    }
  }, [isOpen, initialStep, brief.specialRequests, brief.hostName, brief.eventDate]);

  if (!isOpen) return null;

  const subtotal = cart.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
  const freeShippingThreshold = 200;
  const shipping =
    fulfillmentMethod === 'pickup' || subtotal === 0 || subtotal >= freeShippingThreshold ? 0 : 18;
  const total = subtotal + shipping;
  const budgetDelta = brief.budget - subtotal;
  const overBudget = budgetDelta < 0;
  const budgetPct = Math.min(100, Math.round((subtotal / Math.max(1, brief.budget)) * 100));

  const handleCopyList = () => {
    const lines = [
      `CymbalMart Party Shopping List — ${PARTY_TYPE_LABELS[brief.partyType]} (${brief.guests} guests)`,
      `Budget Cap: $${brief.budget.toFixed(2)}`,
      brief.specialRequests ? `Special Requests: ${brief.specialRequests}` : '',
      '',
      ...cart.map(
        (c) =>
          `- ${c.quantity}× ${c.product.name} [${c.product.aisle}] (${c.product.unitLabel}) — $${(
            c.product.price * c.quantity
          ).toFixed(2)}`
      ),
      '',
      `Subtotal: $${subtotal.toFixed(2)}`,
    ].filter(Boolean);
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleQuickSave = () => {
    const title = `${PARTY_TYPE_LABELS[brief.partyType]} (${brief.guests} Guests)`;
    onSavePlan(title);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="CymbalMart Shopping Bag"
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-[#E5E2DC] bg-[#FAF9F7] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-white px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#18181B]">
              {confirmedOrder
                ? `CymbalMart Order ${confirmedOrder.orderNumber}`
                : step === 'checkout'
                  ? 'Finalize & Checkout'
                  : 'CymbalMart Shopping Bag'}
            </h2>
            <p className="text-xs text-[#71717A] tabular-nums">
              {confirmedOrder
                ? confirmedOrder.fulfillmentMethod === 'pickup'
                  ? 'Confirmed · Ready for CymbalMart Curbside Pickup'
                  : 'Confirmed · Scheduled for Local Courier Delivery'
                : `${cart.reduce((s, c) => s + c.quantity, 0)} packs · Sized for ${brief.guests} guests`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E2DC] text-[#52525B] hover:bg-[#FAF9F7] hover:text-[#18181B] transition-colors"
            aria-label="Close shopping bag"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="rounded-xl border border-[#2E5A3E]/25 bg-[#EFF5F1] p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#2E5A3E]">
                <Check className="h-4 w-4" />
                <span>Order {confirmedOrder.orderNumber} Confirmed</span>
              </div>
              <p className="mt-1.5 text-sm text-[#27272A]">
                {confirmedOrder.fulfillmentMethod === 'pickup' ? 'Curbside pickup' : 'Delivery'} reserved for{' '}
                <strong>{confirmedOrder.hostName}</strong> ahead of{' '}
                <span className="font-mono">{confirmedOrder.eventDate}</span>.
              </p>
              <p className="mt-1 text-xs text-[#52525B]">
                {confirmedOrder.fulfillmentMethod === 'pickup'
                  ? 'CymbalMart Flagship · 220 Lafayette St, Express Pickup Lane 2'
                  : confirmedOrder.deliveryAddress}
              </p>
              {confirmedOrder.specialInstructions && (
                <p className="mt-2 border-t border-[#2E5A3E]/15 pt-2 text-xs text-[#27272A]">
                  Packing note: {confirmedOrder.specialInstructions}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#E5E2DC] bg-white divide-y divide-[#ECE9E2]">
              {confirmedOrder.items.map((entry) => (
                <div key={entry.product.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-[#18181B]">{entry.product.name}</p>
                    <p className="text-xs text-[#71717A] tabular-nums">
                      {entry.product.aisle} · {entry.quantity} × ${entry.product.price.toFixed(2)}
                    </p>
                  </div>
                  <span className="font-mono font-medium text-[#18181B] tabular-nums">
                    ${(entry.product.price * entry.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between px-4 py-3 text-sm font-semibold bg-[#FAF9F7]">
                <span>Total Paid</span>
                <span className="font-mono tabular-nums">${confirmedOrder.total.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onResetOrder();
                setStep('bag');
                onClose();
              }}
              className="w-full rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#27272A] transition-colors"
            >
              Plan Another CymbalMart Event
            </button>
          </div>
        ) : step === 'checkout' ? (
          <form
            className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
            onSubmit={(e) => {
              e.preventDefault();
              onPlaceOrder({
                hostName,
                eventDate,
                fulfillmentMethod,
                deliveryAddress,
                specialInstructions,
              });
            }}
          >
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-[#52525B] mb-1.5">
                  CymbalMart Fulfillment
                </span>
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#ECE9E2] p-1">
                  <button
                    type="button"
                    onClick={() => setFulfillmentMethod('delivery')}
                    className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                      fulfillmentMethod === 'delivery'
                        ? 'bg-white text-[#18181B] shadow-sm'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    Courier Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillmentMethod('pickup')}
                    className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                      fulfillmentMethod === 'pickup'
                        ? 'bg-white text-[#18181B] shadow-sm'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    Free Curbside Pickup
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#52525B] mb-1.5" htmlFor="checkout-name">
                    Host Name
                  </label>
                  <input
                    id="checkout-name"
                    required
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="w-full rounded-lg border border-[#D4D0C8] bg-white px-3.5 py-2 text-sm text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#52525B] mb-1.5" htmlFor="checkout-date">
                    Event Date
                  </label>
                  <input
                    id="checkout-date"
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full rounded-lg border border-[#D4D0C8] bg-white px-3.5 py-2 text-sm font-mono text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
                  />
                </div>
              </div>

              {fulfillmentMethod === 'delivery' ? (
                <div>
                  <label className="block text-xs font-medium text-[#52525B] mb-1.5" htmlFor="checkout-address">
                    Delivery Street Address
                  </label>
                  <textarea
                    id="checkout-address"
                    rows={2}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    className="w-full rounded-lg border border-[#D4D0C8] bg-white px-3.5 py-2 text-sm text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-[#E5E2DC] bg-white p-3.5 text-xs text-[#52525B]">
                  <p className="font-semibold text-[#18181B]">CymbalMart Flagship Pickup</p>
                  <p className="mt-0.5">220 Lafayette St · Express Curbside Lane 2 (Ready in 2 hours)</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#52525B] mb-1.5" htmlFor="checkout-notes">
                  Special Requests &amp; Packing Notes
                </label>
                <textarea
                  id="checkout-notes"
                  rows={2}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Allergen separation notes, gate code, or fragile packing instructions..."
                  className="w-full rounded-lg border border-[#D4D0C8] bg-white px-3.5 py-2 text-sm text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-[#E5E2DC] bg-white p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#52525B]">
                  <span>Subtotal ({cart.length} items)</span>
                  <span className="font-mono tabular-nums">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#52525B]">
                  <span>{fulfillmentMethod === 'pickup' ? 'Curbside Pickup' : 'Courier Delivery'}</span>
                  <span className="font-mono tabular-nums">
                    {shipping === 0 ? 'Complimentary' : `$${shipping.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#ECE9E2] pt-2 font-semibold text-[#18181B]">
                  <span>Order Total</span>
                  <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setStep('bag')}
                className="rounded-lg border border-[#D4D0C8] bg-white px-4 py-2.5 text-sm font-medium text-[#18181B] hover:bg-[#FAF9F7] transition-colors"
              >
                Back to Bag
              </button>
              <button
                type="submit"
                className="flex-1 rounded-lg bg-[#7C1D3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#64162E] transition-colors"
              >
                Finalize Order · ${total.toFixed(2)}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="border-b border-[#E5E2DC] bg-white px-6 py-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#52525B]">
                  Budget Meter (${brief.budget.toFixed(0)} target)
                </span>
                <span
                  className={`font-mono font-medium tabular-nums ${
                    overBudget ? 'text-[#B91C1C]' : 'text-[#2E5A3E]'
                  }`}
                >
                  {overBudget
                    ? `Over by $${Math.abs(budgetDelta).toFixed(2)}`
                    : `$${budgetDelta.toFixed(2)} remaining`}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ECE9E2]">
                <div
                  className={`h-full transition-all duration-200 ${
                    overBudget ? 'bg-[#B91C1C]' : 'bg-[#7C1D3A]'
                  }`}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
              {overBudget && cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onAskAgentTrim();
                    onClose();
                  }}
                  className="mt-2.5 text-xs font-medium text-[#7C1D3A] underline underline-offset-2 hover:text-[#64162E]"
                >
                  Ask Agent to trim bag under ${brief.budget}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <p className="font-display text-lg font-medium text-[#18181B]">
                    Your CymbalMart bag is empty
                  </p>
                  <p className="mt-1.5 max-w-xs text-sm text-[#71717A]">
                    Define your event brief or ask the Shopping Agent to generate a budget-aligned party list.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E5E2DC] rounded-xl border border-[#E5E2DC] bg-white">
                  {cart.map((entry) => (
                    <div key={entry.product.id} className="flex items-start justify-between gap-4 p-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] text-[#71717A]">
                          <span>{entry.product.aisle}</span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.product.unitLabel}</span>
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-[#18181B] truncate">
                          {entry.product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#71717A] tabular-nums">
                          ${entry.product.price.toFixed(2)} each · Covers ~{entry.quantity * entry.product.servesGuests} guests
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-mono text-sm font-medium text-[#18181B] tabular-nums">
                          ${(entry.product.price * entry.quantity).toFixed(2)}
                        </span>
                        <div className="flex items-center gap-1">
                          <div className="flex items-center rounded-md border border-[#E5E2DC] bg-[#FAF9F7]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(entry.product.id, entry.quantity - 1)}
                              className="flex h-7 w-7 items-center justify-center text-[#52525B] hover:text-[#18181B]"
                              aria-label={`Decrease ${entry.product.name}`}
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-medium tabular-nums">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(entry.product.id, entry.quantity + 1)}
                              className="flex h-7 w-7 items-center justify-center text-[#52525B] hover:text-[#18181B]"
                              aria-label={`Increase ${entry.product.name}`}
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(entry.product.id, 0)}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[#71717A] hover:bg-[#FEE2E2] hover:text-[#B91C1C] transition-colors"
                            aria-label={`Remove ${entry.product.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-[#E5E2DC] bg-white px-6 py-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handleCopyList}
                    className="inline-flex items-center gap-1.5 text-[#52525B] hover:text-[#18181B] transition-colors"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#2E5A3E]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied List' : 'Copy List'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickSave}
                    className="inline-flex items-center gap-1.5 text-[#52525B] hover:text-[#18181B] transition-colors"
                  >
                    {savedNotice ? <Check className="h-3.5 w-3.5 text-[#2E5A3E]" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
                    <span>{savedNotice ? 'Saved Plan' : 'Save Plan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-[#71717A] hover:text-[#B91C1C] transition-colors"
                  >
                    Clear Bag
                  </button>
                </div>

                <div className="space-y-1 border-t border-[#ECE9E2] pt-3 text-sm">
                  <div className="flex justify-between text-[#52525B]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">${subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#71717A]">
                    <span>
                      Delivery (
                      {subtotal >= freeShippingThreshold
                        ? 'Free over $200 or Curbside Pickup'
                        : `$${(freeShippingThreshold - subtotal).toFixed(2)} away from free delivery`}
                      )
                    </span>
                    <span className="font-mono tabular-nums">
                      {shipping === 0 ? '$0.00' : `$${shipping.toFixed(2)}`}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7C1D3A] px-4 py-3 text-sm font-medium text-white hover:bg-[#64162E] transition-colors"
                >
                  <span>Proceed to Checkout · ${total.toFixed(2)}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
};
