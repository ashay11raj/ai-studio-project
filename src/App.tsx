import React, { useEffect, useMemo, useState } from 'react';
import {
  AgentMessage,
  AgentProposal,
  CartItem,
  CatalogItem,
  ConfirmedOrder,
  PartyBrief,
  ProductCategory,
  SavedPlan,
} from './types/party';
import {
  CONSTRAINT_LABELS,
  DEFAULT_BRIEF,
  PARTY_TYPE_LABELS,
  PRESET_PLANS,
  SAMPLE_CATALOG,
  VIBE_STYLE_LABELS,
} from './data/catalog';
import {
  buildCuratedBasket,
  calculateRecommendedQuantity,
  processAgentPrompt,
} from './engine/shoppingAgent';
import { PlannerWorkspace } from './components/PlannerWorkspace';
import { CatalogBrowser } from './components/CatalogBrowser';
import { TemplatesView } from './components/TemplatesView';
import { ChecklistView } from './components/ChecklistView';
import { BagDrawer } from './components/BagDrawer';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CymbalAssistantWidget } from './components/CymbalAssistantWidget';
import { AssistantActionType, AssistantListMutation } from './engine/cymbalAssistant';

type ActiveTab = 'agent' | 'catalog' | 'templates' | 'checklist';

const STORAGE_PLANS_KEY = 'cymbalmart_party_saved_plans_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('agent');
  const [brief, setBrief] = useState<PartyBrief>(DEFAULT_BRIEF);

  const initialCuration = useMemo(
    () => buildCuratedBasket(DEFAULT_BRIEF, SAMPLE_CATALOG),
    []
  );

  const [cart, setCart] = useState<CartItem[]>(() =>
    initialCuration.items.map((entry) => ({
      product: entry.product,
      quantity: entry.quantity,
      addedBy: 'agent',
    }))
  );

  const [messages, setMessages] = useState<AgentMessage[]>(() => [
    {
      id: 'msg-welcome',
      role: 'agent',
      timestamp: 'Now',
      text: `Welcome to CymbalMart Party Planner. I curated an initial ${PARTY_TYPE_LABELS[DEFAULT_BRIEF.partyType]} list for ${DEFAULT_BRIEF.guests} guests in ${VIBE_STYLE_LABELS[DEFAULT_BRIEF.vibe]} ($${initialCuration.totalCost.toFixed(2)} of your $${DEFAULT_BRIEF.budget} budget) honoring your special requests. Adjust your brief above or ask me to refine constraints.`,
      proposal: {
        summary: `${PARTY_TYPE_LABELS[DEFAULT_BRIEF.partyType]} · ${DEFAULT_BRIEF.guests} guests · $${initialCuration.totalCost.toFixed(2)}`,
        mode: 'replace',
        items: initialCuration.items,
        totalCost: initialCuration.totalCost,
      },
      applied: true,
    },
  ]);

  const [userPlans, setUserPlans] = useState<SavedPlan[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PLANS_KEY);
      return raw ? (JSON.parse(raw) as SavedPlan[]) : [];
    } catch {
      return [];
    }
  });

  const [isBagOpen, setIsBagOpen] = useState(false);
  const [bagInitialStep, setBagInitialStep] = useState<'bag' | 'checkout'>('bag');
  const [inspectedProduct, setInspectedProduct] = useState<CatalogItem | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);
  const [autoScaleGuests, setAutoScaleGuests] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLANS_KEY, JSON.stringify(userPlans));
    } catch {
      // Ignore storage quota issues
    }
  }, [userPlans]);

  const totalPacks = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const handleOpenBag = (startAtCheckout = false) => {
    setBagInitialStep(startAtCheckout ? 'checkout' : 'bag');
    setIsBagOpen(true);
  };

  const handleUpdateBrief = (nextBrief: PartyBrief) => {
    const guestsChanged = nextBrief.guests !== brief.guests;
    setBrief(nextBrief);
    if (guestsChanged && autoScaleGuests) {
      setConfirmedOrder(null);
      setCart((prev) =>
        prev.map((entry) =>
          entry.product.isCustom
            ? entry
            : {
                ...entry,
                quantity: calculateRecommendedQuantity(entry.product, nextBrief.guests),
              }
        )
      );
    }
  };

  const handleAddToCart = (product: CatalogItem, qty: number) => {
    setConfirmedOrder(null);
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + qty } : c
        );
      }
      return [...prev, { product, quantity: qty, addedBy: 'manual' }];
    });
  };

  const handleAddCustomItem = (name: string, price: number, qty: number) => {
    setConfirmedOrder(null);
    const customProduct: CatalogItem = {
      id: `custom-${Date.now()}`,
      sku: 'CUSTOM',
      aisle: 'Custom Host Item',
      name,
      brand: 'Host Addition',
      category: 'Grazing & Serveware',
      price,
      unitLabel: 'Custom Unit',
      servesGuests: brief.guests,
      scalingMode: 'flat',
      vibes: [brief.vibe],
      partyTypes: [brief.partyType],
      tags: [],
      ecoFriendly: false,
      priorityTier: 'essential',
      description: 'Customer-added custom item.',
      material: 'Custom',
      dimensions: 'Standard',
      svgMotif: 'bowl',
      swatchColors: ['#7C1D3A', '#FAF9F7'],
      inStock: true,
      isCustom: true,
    };
    setCart((prev) => [...prev, { product: customProduct, quantity: qty, addedBy: 'manual' }]);
  };

  const handleUpdateQty = (productId: string, nextQty: number) => {
    setConfirmedOrder(null);
    setCart((prev) => {
      if (nextQty <= 0) {
        return prev.filter((c) => c.product.id !== productId);
      }
      return prev.map((c) => (c.product.id === productId ? { ...c, quantity: nextQty } : c));
    });
  };

  const handleMutateList = (mutation: AssistantListMutation) => {
    if (mutation.type === 'add-product') {
      handleAddToCart(mutation.product, mutation.quantity);
    } else if (mutation.type === 'set-qty') {
      handleUpdateQty(mutation.productId, mutation.quantity);
    } else if (mutation.type === 'remove-product') {
      handleUpdateQty(mutation.productId, 0);
    } else if (mutation.type === 'update-budget') {
      setBrief((prev) => ({ ...prev, budget: mutation.budget }));
    } else if (mutation.type === 'update-guests') {
      handleUpdateBrief({ ...brief, guests: mutation.guests });
    }
  };

  const handleSwapItem = (currentProductId: string, replacement: CatalogItem) => {
    setConfirmedOrder(null);
    const qty = calculateRecommendedQuantity(replacement, brief.guests);
    let previousName = '';
    setCart((prev) =>
      prev.map((c) => {
        if (c.product.id === currentProductId) {
          previousName = c.product.name;
          return { product: replacement, quantity: qty, addedBy: 'manual' };
        }
        return c;
      })
    );

    if (previousName) {
      setMessages((prev) => [
        ...prev,
        {
          id: `agent-swap-${Date.now()}`,
          role: 'agent',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          text: `Swapped "${previousName}" for ${qty}× ${replacement.name} ($${(replacement.price * qty).toFixed(2)}) in your CymbalMart list.`,
        },
      ]);
    }
  };

  const handleApplyProposal = (messageId: string, proposal: AgentProposal) => {
    setConfirmedOrder(null);
    setCart((prev) => {
      if (proposal.mode === 'replace') {
        return proposal.items.map((entry) => ({
          product: entry.product,
          quantity: entry.quantity,
          addedBy: 'agent',
        }));
      }
      if (proposal.mode === 'remove' && proposal.removeIds) {
        return prev.filter((c) => !proposal.removeIds!.includes(c.product.id));
      }
      const next = [...prev];
      for (const entry of proposal.items) {
        const idx = next.findIndex((c) => c.product.id === entry.product.id);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + entry.quantity,
            addedBy: 'agent',
          };
        } else {
          next.push({ product: entry.product, quantity: entry.quantity, addedBy: 'agent' });
        }
      }
      return next;
    });

    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, applied: true } : m))
    );
  };

  const handleSendPrompt = (promptText: string) => {
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: AgentMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: promptText,
      timestamp: nowStr,
    };

    const { updatedBrief, reply } = processAgentPrompt(
      promptText,
      brief,
      cart,
      SAMPLE_CATALOG
    );

    setBrief(updatedBrief);
    setMessages((prev) => [...prev, userMsg, reply]);
  };

  const handleGenerateFromBrief = () => {
    const activeConstraintsText =
      brief.constraints.length > 0
        ? ` · Constraints: ${brief.constraints.map((c) => CONSTRAINT_LABELS[c]).join(', ')}`
        : '';
    const promptText = `Curate ${PARTY_TYPE_LABELS[brief.partyType]} for ${brief.guests} guests under $${brief.budget} (${VIBE_STYLE_LABELS[brief.vibe]})${activeConstraintsText}${brief.specialRequests ? ` · Special requests: ${brief.specialRequests}` : ''}`;
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const userMsg: AgentMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: promptText,
      timestamp: nowStr,
    };

    const curated = buildCuratedBasket(brief, SAMPLE_CATALOG);
    const delta = brief.budget - curated.totalCost;

    // Immediately sync the live shopping list for busy hosts so Step 2 (Review List) reflects the brief right away
    setConfirmedOrder(null);
    setCart(
      curated.items.map((entry) => ({
        product: entry.product,
        quantity: entry.quantity,
        addedBy: 'agent',
      }))
    );

    const constraintNote =
      curated.matchedConstraints.length > 0
        ? ` Honored constraints: ${curated.matchedConstraints.map((c) => CONSTRAINT_LABELS[c]).join(', ')}.`
        : '';

    const reply: AgentMessage = {
      id: `agent-${Date.now() + 1}`,
      role: 'agent',
      timestamp: nowStr,
      text: `Updated your CymbalMart list for ${brief.guests} guests (${PARTY_TYPE_LABELS[brief.partyType]} · ${VIBE_STYLE_LABELS[brief.vibe]}). Total is $${curated.totalCost.toFixed(2)} — ${
        delta >= 0
          ? `$${delta.toFixed(2)} under your $${brief.budget} cap`
          : `$${Math.abs(delta).toFixed(2)} above your $${brief.budget} cap`
      }.${constraintNote}${curated.note ? ' ' + curated.note : ''}`,
      proposal: {
        summary: `${PARTY_TYPE_LABELS[brief.partyType]} · ${brief.guests} guests · $${curated.totalCost.toFixed(2)}`,
        mode: 'replace',
        items: curated.items,
        totalCost: curated.totalCost,
      },
      applied: true,
    };

    setMessages((prev) => [...prev, userMsg, reply]);
  };

  const handleLoadPlan = (plan: SavedPlan) => {
    setConfirmedOrder(null);
    setBrief(plan.brief);
    const loadedCart: CartItem[] = plan.items.flatMap((entry) => {
      const product = SAMPLE_CATALOG.find((c) => c.id === entry.productId);
      return product ? [{ product, quantity: entry.quantity, addedBy: 'agent' }] : [];
    });

    setCart(loadedCart);
    const total = loadedCart.reduce((s, c) => s + c.product.price * c.quantity, 0);
    setMessages((prev) => [
      ...prev,
      {
        id: `agent-load-${Date.now()}`,
        role: 'agent',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: `Loaded CymbalMart blueprint "${plan.title}" (${plan.brief.guests} guests · $${total.toFixed(2)}) into your Review List.`,
      },
    ]);
    setActiveTab('agent');
  };

  const handleSaveCurrentPlan = (title: string) => {
    const newPlan: SavedPlan = {
      id: `plan-${Date.now()}`,
      title,
      subtitle: `${brief.guests} guests · $${subtotal.toFixed(2)} total · ${VIBE_STYLE_LABELS[brief.vibe]}`,
      brief: { ...brief },
      items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
      createdAt: new Date().toLocaleDateString(),
    };
    setUserPlans((prev) => [newPlan, ...prev]);
  };

  const handleFillZoneWithAgent = (category: ProductCategory) => {
    setActiveTab('agent');
    handleSendPrompt(`Add ${category} items for ${brief.guests} guests`);
  };

  const handlePlaceOrder = (details: {
    hostName: string;
    eventDate: string;
    fulfillmentMethod: 'delivery' | 'pickup';
    deliveryAddress: string;
    specialInstructions: string;
  }) => {
    const shipping =
      details.fulfillmentMethod === 'pickup' || subtotal >= 200 || subtotal === 0 ? 0 : 18;
    const orderNum = `#CM-${Math.floor(1000 + Math.random() * 9000)}`;
    setConfirmedOrder({
      orderNumber: orderNum,
      placedAt: new Date().toLocaleString(),
      hostName: details.hostName,
      eventDate: details.eventDate,
      fulfillmentMethod: details.fulfillmentMethod,
      deliveryAddress: details.deliveryAddress,
      specialInstructions: details.specialInstructions,
      items: [...cart],
      subtotal,
      shipping,
      total: subtotal + shipping,
    });
    setCart([]);
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'agent', label: 'Party Planner' },
    { id: 'catalog', label: 'Catalog' },
    { id: 'templates', label: 'Templates' },
    { id: 'checklist', label: 'Checklist' },
  ];

  const inspectedCartQty = inspectedProduct
    ? cart.find((c) => c.product.id === inspectedProduct.id)?.quantity || 0
    : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#18181B]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E5E2DC] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('agent');
            }}
            className="font-display text-xl font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0"
          >
            CymbalMart
          </a>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'text-[#18181B] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[1.5px] after:bg-[#7C1D3A]'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleOpenBag(false)}
              className="rounded-lg bg-[#7C1D3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#64162E] transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              Bag ({totalPacks}) · ${subtotal.toFixed(2)}
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="flex md:hidden border-t border-[#ECE9E2] bg-white px-4 py-2 gap-4 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 ${
                activeTab === item.id
                  ? 'text-[#7C1D3A] underline underline-offset-4'
                  : 'text-[#52525B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content Viewport */}
      <main id="top" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'agent' && (
          <PlannerWorkspace
            catalog={SAMPLE_CATALOG}
            brief={brief}
            autoScaleGuests={autoScaleGuests}
            onToggleAutoScale={setAutoScaleGuests}
            onUpdateBrief={handleUpdateBrief}
            messages={messages}
            onSendPrompt={handleSendPrompt}
            onApplyProposal={handleApplyProposal}
            onGenerateFromBrief={handleGenerateFromBrief}
            cart={cart}
            onAddProduct={handleAddToCart}
            onAddCustomItem={handleAddCustomItem}
            onUpdateQty={handleUpdateQty}
            onSwapItem={handleSwapItem}
            onOpenBag={handleOpenBag}
            onInspectProduct={setInspectedProduct}
          />
        )}

        {activeTab === 'catalog' && (
          <CatalogBrowser
            catalog={SAMPLE_CATALOG}
            cart={cart}
            guests={brief.guests}
            onAdd={handleAddToCart}
            onUpdateQty={handleUpdateQty}
            onInspectProduct={setInspectedProduct}
          />
        )}

        {activeTab === 'templates' && (
          <TemplatesView
            presets={PRESET_PLANS}
            userPlans={userPlans}
            catalog={SAMPLE_CATALOG}
            onLoadPlan={handleLoadPlan}
            onDeletePlan={(id) => setUserPlans((prev) => prev.filter((p) => p.id !== id))}
          />
        )}

        {activeTab === 'checklist' && (
          <ChecklistView
            brief={brief}
            cart={cart}
            onFillZoneWithAgent={handleFillZoneWithAgent}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#E5E2DC] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#71717A] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>CymbalMart · Party Planner Shopping Agent</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className="hover:text-[#18181B] transition-colors"
            >
              Browse Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className="hover:text-[#18181B] transition-colors"
            >
              Party Templates
            </button>
            <button
              type="button"
              onClick={() => handleOpenBag(true)}
              className="hover:text-[#18181B] transition-colors"
            >
              Checkout
            </button>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      <ProductDetailModal
        item={inspectedProduct}
        guests={brief.guests}
        cartQuantity={inspectedCartQty}
        onClose={() => setInspectedProduct(null)}
        onAdd={handleAddToCart}
        onUpdateQty={handleUpdateQty}
      />

      {/* Slide-Over Shopping Bag & Checkout Drawer */}
      <BagDrawer
        isOpen={isBagOpen}
        initialStep={bagInitialStep}
        onClose={() => setIsBagOpen(false)}
        cart={cart}
        brief={brief}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        onAskAgentTrim={() => handleSendPrompt('Trim my bag to stay under budget')}
        onSavePlan={handleSaveCurrentPlan}
        confirmedOrder={confirmedOrder}
        onPlaceOrder={handlePlaceOrder}
        onResetOrder={() => setConfirmedOrder(null)}
      />

      {/* Built-In Rule-Based CymbalMart Assistant */}
      <CymbalAssistantWidget
        catalog={SAMPLE_CATALOG}
        cart={cart}
        brief={brief}
        confirmedOrder={confirmedOrder}
        onAddProduct={handleAddToCart}
        onInspectProduct={setInspectedProduct}
        onMutateList={handleMutateList}
        onAction={(action: AssistantActionType) => {
          if (action === 'open-bag') {
            handleOpenBag(false);
          } else if (action === 'open-checkout') {
            handleOpenBag(true);
          } else if (action === 'trim-budget') {
            setActiveTab('agent');
            handleSendPrompt('Trim my bag to stay under budget');
          } else if (action === 'go-catalog') {
            setActiveTab('catalog');
          }
        }}
      />
    </div>
  );
}
