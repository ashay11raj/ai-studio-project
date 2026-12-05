import React from 'react';
import { X, Plus, Minus, Leaf, Check } from 'lucide-react';
import { CatalogItem } from '../types/party';
import { ProductVisual } from './ProductVisual';
import { calculateRecommendedQuantity } from '../engine/shoppingAgent';

interface ProductDetailModalProps {
  item: CatalogItem | null;
  guests: number;
  cartQuantity: number;
  onClose: () => void;
  onAdd: (item: CatalogItem, qty: number) => void;
  onUpdateQty: (id: string, qty: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  item,
  guests,
  cartQuantity,
  onClose,
  onAdd,
  onUpdateQty,
}) => {
  if (!item) return null;

  const recommendedQty = calculateRecommendedQuantity(item, guests);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div
        className="relative grid w-full max-w-3xl overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white shadow-xl md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#18181B] border border-[#E5E2DC] hover:bg-[#FAF9F7] transition-colors"
          aria-label="Close product details"
        >
          <X className="h-4 w-4" />
        </button>

        <ProductVisual item={item} className="aspect-[4/3] md:aspect-auto md:min-h-[360px]" />

        <div className="flex flex-col justify-between p-6 md:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#71717A]">
              <span>{item.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{item.aisle}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{item.sku}</span>
            </div>

            <h2 id="pdp-title" className="mt-2 font-display text-2xl font-semibold text-[#18181B]">
              {item.name}
            </h2>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-xl font-medium text-[#18181B] tabular-nums">
                ${item.price.toFixed(2)}
              </span>
              <span className="text-sm text-[#71717A]">/ {item.unitLabel}</span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#52525B]">{item.description}</p>

            <dl className="mt-5 space-y-2 border-t border-[#ECE9E2] pt-4 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-[#71717A]">Material</dt>
                <dd className="font-medium text-[#18181B] text-right">{item.material}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#71717A]">Dimensions</dt>
                <dd className="font-medium text-[#18181B] text-right">{item.dimensions}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#71717A]">Guest Coverage</dt>
                <dd className="font-medium text-[#18181B] text-right tabular-nums">
                  {recommendedQty} {recommendedQty === 1 ? 'unit' : 'units'} recommended for {guests} guests
                </dd>
              </div>
              {item.ecoFriendly && (
                <div className="flex items-center gap-1.5 pt-1 text-[#2E5A3E] font-medium">
                  <Leaf className="h-3.5 w-3.5" />
                  <span>Sustainable / Reusable or Compostable Material</span>
                </div>
              )}
            </dl>
          </div>

          <div className="mt-6 border-t border-[#ECE9E2] pt-5">
            {cartQuantity > 0 ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#2E5A3E]">
                  <Check className="h-4 w-4" />
                  <span>In Shopping Bag</span>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] p-1">
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.id, cartQuantity - 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-[#18181B] hover:bg-white transition-colors"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono text-sm font-medium tabular-nums">
                    {cartQuantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQty(item.id, cartQuantity + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-[#18181B] hover:bg-white transition-colors"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    onAdd(item, recommendedQty);
                    onClose();
                  }}
                  className="flex-1 rounded-lg bg-[#7C1D3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#64162E] transition-colors whitespace-nowrap"
                >
                  Add {recommendedQty} for {guests} Guests · ${(item.price * recommendedQty).toFixed(2)}
                </button>
                {recommendedQty > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onAdd(item, 1);
                      onClose();
                    }}
                    className="rounded-lg border border-[#D4D0C8] bg-white px-4 py-2.5 text-sm font-medium text-[#18181B] hover:bg-[#FAF9F7] transition-colors whitespace-nowrap"
                  >
                    Add 1 Unit
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
