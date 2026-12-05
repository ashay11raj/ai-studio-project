import React from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import { CatalogItem, SavedPlan } from '../types/party';
import { PARTY_TYPE_LABELS, VIBE_PALETTES, VIBE_STYLE_LABELS } from '../data/catalog';

interface TemplatesViewProps {
  presets: SavedPlan[];
  userPlans: SavedPlan[];
  catalog: CatalogItem[];
  onLoadPlan: (plan: SavedPlan) => void;
  onDeletePlan: (planId: string) => void;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  presets,
  userPlans,
  catalog,
  onLoadPlan,
  onDeletePlan,
}) => {
  const renderPlanCard = (plan: SavedPlan, isCustom: boolean) => {
    const resolvedItems = plan.items
      .map((entry) => ({
        product: catalog.find((c) => c.id === entry.productId),
        quantity: entry.quantity,
      }))
      .filter((e): e is { product: CatalogItem; quantity: number } => Boolean(e.product));

    const totalCost = resolvedItems.reduce((s, e) => s + e.product.price * e.quantity, 0);

    return (
      <article
        key={plan.id}
        className="flex flex-col justify-between rounded-2xl border border-[#E5E2DC] bg-white p-6"
      >
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#71717A]">
            <span>{PARTY_TYPE_LABELS[plan.brief.partyType]}</span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {VIBE_PALETTES[plan.brief.vibe].map((hex) => (
                <span
                  key={hex}
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <h2 className="mt-2 font-display text-xl font-semibold text-[#18181B]">{plan.title}</h2>
          <p className="mt-1 text-xs text-[#52525B]">{plan.subtitle}</p>

          <div className="mt-4 space-y-1.5 border-t border-[#ECE9E2] pt-4 text-xs">
            {resolvedItems.slice(0, 5).map(({ product, quantity }) => (
              <div key={product.id} className="flex items-center justify-between text-[#52525B]">
                <span className="truncate pr-3">
                  {quantity}× {product.name}
                </span>
                <span className="font-mono tabular-nums text-[#18181B]">
                  ${(product.price * quantity).toFixed(2)}
                </span>
              </div>
            ))}
            {resolvedItems.length > 5 && (
              <p className="text-[11px] text-[#71717A]">
                +{resolvedItems.length - 5} more curated catalog items
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#ECE9E2] pt-4">
          <div>
            <p className="text-[11px] text-[#71717A]">{VIBE_STYLE_LABELS[plan.brief.vibe]}</p>
            <p className="font-mono text-base font-semibold text-[#18181B] tabular-nums">
              ${totalCost.toFixed(2)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isCustom && (
              <button
                type="button"
                onClick={() => onDeletePlan(plan.id)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E2DC] text-[#71717A] hover:bg-[#FEE2E2] hover:text-[#B91C1C] transition-colors"
                aria-label={`Delete saved plan ${plan.title}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onLoadPlan(plan)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C1D3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#64162E] transition-colors whitespace-nowrap"
            >
              <span>Load into Planner</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-10">
      <section className="space-y-5">
        <div className="border-b border-[#E5E2DC] pb-4">
          <p className="text-xs font-medium text-[#71717A]">CymbalMart Ready-to-Load Blueprints</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#18181B]">
            Curated Party Templates
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B]">
            Load a pre-balanced CymbalMart bundle directly into the Shopping Agent to adjust guest counts, constraints, or swap items.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {presets.map((plan) => renderPlanCard(plan, false))}
        </div>
      </section>

      {userPlans.length > 0 && (
        <section className="space-y-5">
          <div className="border-b border-[#E5E2DC] pb-3">
            <h2 className="font-display text-2xl font-semibold text-[#18181B]">Your Saved Plans</h2>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {userPlans.map((plan) => renderPlanCard(plan, true))}
          </div>
        </section>
      )}
    </div>
  );
};
