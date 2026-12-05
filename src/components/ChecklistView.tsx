import React, { useState } from 'react';
import { CheckCircle2, Circle, ArrowRight } from 'lucide-react';
import { CartItem, PartyBrief, ProductCategory } from '../types/party';
import { PARTY_CHECKLIST_ZONES, PARTY_TYPE_LABELS } from '../data/catalog';

interface ChecklistViewProps {
  brief: PartyBrief;
  cart: CartItem[];
  onFillZoneWithAgent: (category: ProductCategory) => void;
}

export const ChecklistView: React.FC<ChecklistViewProps> = ({
  brief,
  cart,
  onFillZoneWithAgent,
}) => {
  const [manualChecked, setManualChecked] = useState<Record<string, boolean>>({});

  const toggleManual = (id: string) => {
    setManualChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E2DC] pb-5">
        <p className="text-xs font-medium text-[#71717A]">
          {PARTY_TYPE_LABELS[brief.partyType]} · {brief.guests} Guests · {brief.eventDate}
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-[#18181B]">
          Host Readiness Checklist
        </h1>
        <p className="mt-1.5 text-sm text-[#52525B]">
          Cross-references your current CymbalMart shopping list against every entertaining zone for {brief.guests} guests.
          {brief.specialRequests ? ` Active request: ${brief.specialRequests}.` : ''}
        </p>
      </div>

      <div className="divide-y divide-[#E5E2DC] rounded-2xl border border-[#E5E2DC] bg-white">
        {PARTY_CHECKLIST_ZONES.map((zone) => {
          const matchingItems = cart.filter((c) => c.product.category === zone.category);
          const totalCovered = matchingItems.reduce(
            (max, entry) => Math.max(max, entry.quantity * entry.product.servesGuests),
            0
          );
          const hasItems = matchingItems.length > 0;
          const isFullyCovered = hasItems && (zone.category !== 'Tableware' || totalCovered >= brief.guests);
          const isChecked = manualChecked[zone.id] ?? isFullyCovered;

          return (
            <div
              key={zone.id}
              className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => toggleManual(zone.id)}
                  className="mt-0.5 text-[#7C1D3A] focus:outline-none"
                  aria-label={`Mark ${zone.title} as complete`}
                >
                  {isChecked ? (
                    <CheckCircle2 className="h-5 w-5 text-[#2E5A3E]" />
                  ) : (
                    <Circle className="h-5 w-5 text-[#A1A1AA]" />
                  )}
                </button>

                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
                    <span>{zone.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Prep {zone.timing}</span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-semibold text-[#18181B]">
                    {zone.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#52525B]">{zone.prepNote}</p>

                  {hasItems ? (
                    <p className="mt-2 text-xs font-medium text-[#2E5A3E] tabular-nums">
                      Covered by {matchingItems.length} bag item{matchingItems.length === 1 ? '' : 's'} (
                      {matchingItems.map((m) => `${m.quantity}× ${m.product.name}`).join(', ')})
                    </p>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-[#B45309]">
                      No items in bag for this zone yet
                    </p>
                  )}
                </div>
              </div>

              <div className="shrink-0 pl-9 sm:pl-0">
                {!hasItems ? (
                  <button
                    type="button"
                    onClick={() => onFillZoneWithAgent(zone.category)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C1D3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#64162E] transition-colors whitespace-nowrap"
                  >
                    <span>Ask Agent to Fill Zone</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onFillZoneWithAgent(zone.category)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] px-3.5 py-2 text-xs font-medium text-[#18181B] hover:bg-white transition-colors whitespace-nowrap"
                  >
                    <span>Suggest Additions</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
