import React, { useMemo, useState } from 'react';
import { Search, Plus, Minus, Leaf } from 'lucide-react';
import { CartItem, CatalogItem, ProductCategory, VibeStyle } from '../types/party';
import { CATALOG_CATEGORIES, VIBE_STYLE_LABELS } from '../data/catalog';
import { ProductVisual } from './ProductVisual';
import { calculateRecommendedQuantity } from '../engine/shoppingAgent';

interface CatalogBrowserProps {
  catalog: CatalogItem[];
  cart: CartItem[];
  guests: number;
  onAdd: (item: CatalogItem, qty: number) => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onInspectProduct: (item: CatalogItem) => void;
}

export const CatalogBrowser: React.FC<CatalogBrowserProps> = ({
  catalog,
  cart,
  guests,
  onAdd,
  onUpdateQty,
  onInspectProduct,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [selectedVibe, setSelectedVibe] = useState<VibeStyle | 'all'>('all');
  const [ecoOnly, setEcoOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = catalog.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (selectedVibe !== 'all' && !item.vibes.includes(selectedVibe)) return false;
      if (ecoOnly && !item.ecoFriendly) return false;
      if (q) {
        const hay = `${item.name} ${item.brand} ${item.category} ${item.material} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [catalog, search, selectedCategory, selectedVibe, ecoOnly, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#E5E2DC] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#71717A]">CymbalMart Built-In Assortment</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#18181B]">
            CymbalMart Party Catalog
          </h1>
          <p className="mt-1.5 text-sm text-[#52525B] tabular-nums">
            Showing {filtered.length} of {catalog.length} in-stock items · Quantities scale automatically for {guests} guests
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plates, coupes, candles..."
              aria-label="Search party catalog"
              className="w-64 rounded-lg border border-[#D4D0C8] bg-white pl-9 pr-3 py-2 text-sm text-[#18181B] placeholder:text-[#71717A] focus:border-[#7C1D3A] focus:outline-none"
            />
          </div>

          <select
            value={selectedVibe}
            onChange={(e) => setSelectedVibe(e.target.value as VibeStyle | 'all')}
            aria-label="Filter by aesthetic vibe"
            className="rounded-lg border border-[#D4D0C8] bg-white px-3 py-2 text-sm text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
          >
            <option value="all">All Aesthetics</option>
            {(Object.keys(VIBE_STYLE_LABELS) as VibeStyle[]).map((v) => (
              <option key={v} value={v}>
                {VIBE_STYLE_LABELS[v]}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
            aria-label="Sort catalog"
            className="rounded-lg border border-[#D4D0C8] bg-white px-3 py-2 text-sm text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
          >
            <option value="featured">Curated Order</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Category Segmented Controls & Eco Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#ECE9E2] p-1">
          {(['All', ...CATALOG_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-white text-[#18181B] shadow-sm'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#52525B]">
          <input
            type="checkbox"
            checked={ecoOnly}
            onChange={(e) => setEcoOnly(e.target.checked)}
            className="h-4 w-4 rounded border-[#D4D0C8] accent-[#7C1D3A]"
          />
          <Leaf className="h-3.5 w-3.5 text-[#2E5A3E]" />
          <span>Eco-friendly only</span>
        </label>
      </div>

      {/* 3-Column Uniform Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E2DC] bg-white p-12 text-center">
          <p className="font-display text-lg font-medium text-[#18181B]">No catalog items match your filters</p>
          <p className="mt-1 text-sm text-[#71717A]">Try clearing a filter or searching for another entertaining essential.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCategory('All');
              setSelectedVibe('all');
              setEcoOnly(false);
            }}
            className="mt-4 rounded-lg border border-[#D4D0C8] bg-white px-4 py-2 text-xs font-medium text-[#18181B] hover:bg-[#FAF9F7]"
          >
            Reset Catalog Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const cartEntry = cart.find((c) => c.product.id === item.id);
            const qtyInBag = cartEntry?.quantity || 0;
            const recQty = calculateRecommendedQuantity(item, guests);

            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E2DC] bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => onInspectProduct(item)}
                  className="block w-full text-left focus:outline-none"
                >
                  <ProductVisual item={item} className="aspect-[4/3] w-full" />
                </button>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#71717A]">
                      <span>{item.category}</span>
                      <span className="tabular-nums">{item.unitLabel}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="mt-1.5 block text-left font-display text-base font-semibold text-[#18181B] hover:text-[#7C1D3A] transition-colors"
                    >
                      {item.name}
                    </button>

                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#52525B]">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-[#ECE9E2] pt-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[15px] font-semibold text-[#18181B] tabular-nums">
                        ${item.price.toFixed(2)}
                      </span>
                      <span className="text-[11px] text-[#71717A] tabular-nums">
                        Suggested for {guests}: {recQty} {recQty === 1 ? 'pk' : 'pks'}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      {qtyInBag > 0 ? (
                        <div className="flex w-full items-center justify-between rounded-lg border border-[#7C1D3A]/30 bg-[#7C1D3A]/5 px-2 py-1">
                          <span className="pl-2 text-xs font-medium text-[#7C1D3A]">In Bag</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, qtyInBag - 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-[#18181B] border border-[#E5E2DC] hover:bg-[#FAF9F7]"
                              aria-label={`Decrease ${item.name}`}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                              {qtyInBag}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, qtyInBag + 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-[#18181B] border border-[#E5E2DC] hover:bg-[#FAF9F7]"
                              aria-label={`Increase ${item.name}`}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAdd(item, recQty)}
                          className="w-full rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] px-3 py-2 text-xs font-medium text-[#18181B] hover:border-[#7C1D3A] hover:bg-[#7C1D3A] hover:text-white transition-colors whitespace-nowrap"
                        >
                          Add {recQty} to Bag · ${(item.price * recQty).toFixed(2)}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
