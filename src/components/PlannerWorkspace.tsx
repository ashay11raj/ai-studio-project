import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Plus,
  Minus,
  Check,
  ArrowRight,
  Trash2,
  ArrowLeftRight,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useVoiceControl } from '../hooks/useVoiceControl';
import {
  AgentMessage,
  AgentProposal,
  CartItem,
  CatalogItem,
  EventConstraint,
  PartyBrief,
  PartyType,
  VibeStyle,
} from '../types/party';
import {
  CATALOG_CATEGORIES,
  CONSTRAINT_LABELS,
  HERO_IMAGE_PATH,
  PARTY_TYPE_LABELS,
  SPECIAL_REQUEST_PRESETS,
  VIBE_PALETTES,
  VIBE_STYLE_LABELS,
} from '../data/catalog';
import { calculateRecommendedQuantity } from '../engine/shoppingAgent';

interface PlannerWorkspaceProps {
  catalog: CatalogItem[];
  brief: PartyBrief;
  autoScaleGuests: boolean;
  onToggleAutoScale: (enabled: boolean) => void;
  onUpdateBrief: (next: PartyBrief) => void;
  messages: AgentMessage[];
  onSendPrompt: (promptText: string) => void;
  onApplyProposal: (messageId: string, proposal: AgentProposal) => void;
  onGenerateFromBrief: () => void;
  cart: CartItem[];
  onAddProduct: (product: CatalogItem, qty: number) => void;
  onAddCustomItem: (name: string, price: number, qty: number) => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onSwapItem: (currentProductId: string, replacement: CatalogItem) => void;
  onOpenBag: (startAtCheckout?: boolean) => void;
  onInspectProduct: (item: CatalogItem) => void;
}

const QUICK_PROMPTS = [
  'Cocktail soirée for 20 guests under $450',
  'Switch to shatterproof outdoor glassware',
  'Make tableware compostable for zero cleanup',
  'Add allergen-safe bowls & menu labels',
  'Trim my bag to stay under budget',
];

const SELECTABLE_CONSTRAINTS: EventConstraint[] = [
  'shatterproof',
  'zero-cleanup',
  'outdoor-ready',
  'mocktail-friendly',
  'allergen-safe',
];

export const PlannerWorkspace: React.FC<PlannerWorkspaceProps> = ({
  catalog,
  brief,
  autoScaleGuests,
  onToggleAutoScale,
  onUpdateBrief,
  messages,
  onSendPrompt,
  onApplyProposal,
  onGenerateFromBrief,
  cart,
  onAddProduct,
  onAddCustomItem,
  onUpdateQty,
  onSwapItem,
  onOpenBag,
  onInspectProduct,
}) => {
  const [input, setInput] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [addPanelMode, setAddPanelMode] = useState<'none' | 'catalog' | 'custom'>('none');
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>(catalog[0]?.id || '');
  const [catalogAddQty, setCatalogAddQty] = useState<number>(1);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('35');
  const [customQty, setCustomQty] = useState('1');

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const defineRef = useRef<HTMLElement | null>(null);
  const reviewRef = useRef<HTMLElement | null>(null);
  const speakNextAgentReplyRef = useRef(false);
  const lastSpokenMessageIdRef = useRef<string>(messages[0]?.id || '');

  const {
    recognitionSupported,
    synthesisSupported,
    isListening,
    isSpeaking,
    voiceRepliesEnabled,
    setVoiceRepliesEnabled,
    interimTranscript,
    voiceNotice,
    clearVoiceNotice,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useVoiceControl(false);

  useEffect(() => {
    const latest = messages[messages.length - 1];
    if (!latest || latest.role !== 'agent' || latest.id === lastSpokenMessageIdRef.current) {
      return;
    }
    if (voiceRepliesEnabled || speakNextAgentReplyRef.current) {
      lastSpokenMessageIdRef.current = latest.id;
      speakNextAgentReplyRef.current = false;
      speak(latest.text);
    }
  }, [messages, voiceRepliesEnabled, speak]);

  const subtotal = cart.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
  const estimatedDelivery = subtotal === 0 || subtotal >= 200 ? 0 : 18;
  const projectedTotal = subtotal + estimatedDelivery;
  const perGuest = brief.guests > 0 ? subtotal / brief.guests : 0;
  const budgetDelta = brief.budget - subtotal;
  const overBudget = budgetDelta < 0;
  const budgetRatio = Math.min(100, Math.round((subtotal / Math.max(1, brief.budget)) * 100));

  const toggleConstraint = (constraint: EventConstraint) => {
    const exists = brief.constraints.includes(constraint);
    const next = exists
      ? brief.constraints.filter((c) => c !== constraint)
      : [...brief.constraints, constraint];
    onUpdateBrief({ ...brief, constraints: next });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onSendPrompt(trimmed);
    setInput('');
    setTimeout(() => {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleAgentMicToggle = () => {
    if (isListening) {
      stopListening();
      return;
    }
    startListening((transcript) => {
      speakNextAgentReplyRef.current = true;
      onSendPrompt(transcript);
      setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    });
  };

  const handleCatalogAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const product = catalog.find((c) => c.id === selectedCatalogId);
    if (!product) return;
    onAddProduct(product, Math.max(1, catalogAddQty));
    setCatalogAddQty(1);
    setAddPanelMode('none');
  };

  const handleCustomAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    const parsedPrice = parseFloat(customPrice);
    const parsedQty = parseInt(customQty, 10);
    if (!trimmed || Number.isNaN(parsedPrice) || parsedPrice <= 0) return;
    onAddCustomItem(trimmed, parsedPrice, Number.isNaN(parsedQty) ? 1 : Math.max(1, parsedQty));
    setCustomName('');
    setCustomPrice('35');
    setCustomQty('1');
    setAddPanelMode('none');
  };

  return (
    <div className="space-y-8">
      {/* 3-Step CUJ Progress Strip */}
      <div className="grid gap-px overflow-hidden rounded-xl border border-[#E5E2DC] bg-[#E5E2DC] sm:grid-cols-3">
        <button
          type="button"
          onClick={() => defineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="flex items-center justify-between bg-white px-5 py-3.5 text-left hover:bg-[#FAF9F7] transition-colors"
        >
          <div>
            <p className="text-xs font-semibold text-[#7C1D3A]">01. Define Event</p>
            <p className="mt-0.5 text-xs text-[#52525B] truncate">
              {PARTY_TYPE_LABELS[brief.partyType]} · {brief.guests} guests · ${brief.budget} cap
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => reviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="flex items-center justify-between bg-white px-5 py-3.5 text-left hover:bg-[#FAF9F7] transition-colors"
        >
          <div>
            <p className="text-xs font-semibold text-[#18181B]">02. Review List</p>
            <p
              className={`mt-0.5 text-xs tabular-nums ${
                overBudget ? 'text-[#B91C1C] font-medium' : 'text-[#2E5A3E] font-medium'
              }`}
            >
              {cart.length} items · ${subtotal.toFixed(2)} (
              {overBudget ? `$${Math.abs(budgetDelta).toFixed(0)} over` : 'aligned'})
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenBag(cart.length > 0)}
          className="flex items-center justify-between bg-white px-5 py-3.5 text-left hover:bg-[#FAF9F7] transition-colors"
        >
          <div>
            <p className="text-xs font-semibold text-[#18181B]">03. Refine &amp; Checkout</p>
            <p className="mt-0.5 text-xs text-[#52525B]">
              {cart.length > 0 ? 'Adjust constraints or finalize order' : 'Curate items to check out'}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-[#7C1D3A] shrink-0" />
        </button>
      </div>

      {/* Step 01: Define Event Brief & Editorial Hero Split */}
      <section ref={defineRef} className="grid gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-[#E5E2DC] bg-white p-6 md:p-8">
          <div>
            <p className="text-xs font-medium text-[#71717A]">
              CymbalMart · Step 01 · Define Event
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#18181B] md:text-4xl [text-wrap:balance]">
              Turn your event brief into a budget-aligned CymbalMart list.
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#52525B]">
              Set your party format, theme, guest count, budget, and special requests. Updating your guest count, budget, or items immediately recalculates all list totals.
            </p>
          </div>

          <div className="mt-5 grid gap-4 border-t border-[#ECE9E2] pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="brief-party-type" className="block text-xs font-medium text-[#52525B] mb-1.5">
                Party Type
              </label>
              <select
                id="brief-party-type"
                value={brief.partyType}
                onChange={(e) => onUpdateBrief({ ...brief, partyType: e.target.value as PartyType })}
                className="w-full rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] px-3 py-2 text-sm font-medium text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
              >
                {(Object.keys(PARTY_TYPE_LABELS) as PartyType[]).map((key) => (
                  <option key={key} value={key}>
                    {PARTY_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="brief-vibe" className="block text-xs font-medium text-[#52525B] mb-1.5">
                Theme &amp; Aesthetic
              </label>
              <select
                id="brief-vibe"
                value={brief.vibe}
                onChange={(e) => onUpdateBrief({ ...brief, vibe: e.target.value as VibeStyle })}
                className="w-full rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] px-3 py-2 text-sm font-medium text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
              >
                {(Object.keys(VIBE_STYLE_LABELS) as VibeStyle[]).map((key) => (
                  <option key={key} value={key}>
                    {VIBE_STYLE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#52525B] mb-1.5">Guest Count</span>
              <div className="flex items-center justify-between rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] px-2 py-1">
                <button
                  type="button"
                  onClick={() => onUpdateBrief({ ...brief, guests: Math.max(4, brief.guests - 2) })}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-white hover:text-[#18181B] transition-colors"
                  aria-label="Decrease guest count"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-sm font-medium text-[#18181B] tabular-nums">
                  {brief.guests} guests
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateBrief({ ...brief, guests: Math.min(100, brief.guests + 2) })}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-[#52525B] hover:bg-white hover:text-[#18181B] transition-colors"
                  aria-label="Increase guest count"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="brief-budget" className="block text-xs font-medium text-[#52525B] mb-1.5">
                Total Budget Cap (USD)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-[#71717A]">
                  $
                </span>
                <input
                  id="brief-budget"
                  type="number"
                  min={80}
                  max={5000}
                  step={10}
                  value={brief.budget}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (!Number.isNaN(parsed)) {
                      onUpdateBrief({ ...brief, budget: Math.max(80, Math.min(5000, parsed)) });
                    }
                  }}
                  className="w-full rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] pl-7 pr-3 py-2 font-mono text-sm font-medium text-[#18181B] tabular-nums focus:border-[#7C1D3A] focus:outline-none"
                />
              </div>
            </div>

            {/* Special Requests Input */}
            <div className="sm:col-span-2">
              <label htmlFor="brief-special-requests" className="block text-xs font-medium text-[#52525B] mb-1.5">
                Special Requests &amp; Constraints
              </label>
              <input
                id="brief-special-requests"
                type="text"
                value={brief.specialRequests}
                onChange={(e) => onUpdateBrief({ ...brief, specialRequests: e.target.value })}
                placeholder="e.g., Nut-free separate bowls, shatterproof outdoor cups, zero-proof mocktail station..."
                className="w-full rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#18181B] placeholder:text-[#71717A] focus:border-[#7C1D3A] focus:bg-white focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SELECTABLE_CONSTRAINTS.map((c) => {
                  const active = brief.constraints.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleConstraint(c)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#7C1D3A] bg-[#7C1D3A]/10 text-[#7C1D3A]'
                          : 'border-[#E5E2DC] bg-[#FAF9F7] text-[#52525B] hover:border-[#D4D0C8] hover:text-[#18181B]'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {CONSTRAINT_LABELS[c]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#ECE9E2] pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#52525B]">
              <input
                type="checkbox"
                checked={autoScaleGuests}
                onChange={(e) => onToggleAutoScale(e.target.checked)}
                className="h-4 w-4 rounded border-[#D4D0C8] accent-[#7C1D3A]"
              />
              <span>Auto-recalculate pack quantities when guest count changes</span>
            </label>

            <button
              type="button"
              onClick={onGenerateFromBrief}
              className="inline-flex items-center gap-2 rounded-lg bg-[#7C1D3A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#64162E] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Curate CymbalMart List</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#71717A]">
            <span>Sample requests:</span>
            {SPECIAL_REQUEST_PRESETS.slice(0, 2).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onUpdateBrief({ ...brief, specialRequests: preset })}
                className="text-left text-[#52525B] underline decoration-[#D4D0C8] underline-offset-2 hover:text-[#7C1D3A]"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[280px] overflow-hidden rounded-2xl border border-[#E5E2DC] bg-[#EAE6DF]">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Sunlit editorial dining table set with stoneware plates, fluted glassware, and brass taper candles"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-8 text-center">
              <p className="font-display text-xl text-[#52525B]">CymbalMart Party Preview</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-6 text-white">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
              <span>{PARTY_TYPE_LABELS[brief.partyType]}</span>
              <span aria-hidden="true">·</span>
              <span>{VIBE_STYLE_LABELS[brief.vibe]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{brief.guests} Guests</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">${brief.budget} Cap</span>
            </div>
            {brief.specialRequests && (
              <p className="mt-1.5 text-xs text-white/80 line-clamp-2">
                Special request: {brief.specialRequests}
              </p>
            )}
            <div className="mt-2.5 flex items-center gap-2">
              {VIBE_PALETTES[brief.vibe].map((hex) => (
                <span
                  key={hex}
                  className="h-3.5 w-3.5 rounded-full border border-white/40"
                  style={{ backgroundColor: hex }}
                  aria-hidden="true"
                />
              ))}
              <span className="ml-1 text-xs text-white/90">Theme palette</span>
            </div>
          </div>
        </div>
      </section>

      {/* Step 02 & 03: Agent Refinement & Budget-Aligned Review Ledger */}
      <section ref={reviewRef} className="grid gap-6 lg:grid-cols-12 items-start">
        {/* CymbalMart Shopping Agent Conversation */}
        <div className="lg:col-span-6 flex flex-col rounded-2xl border border-[#E5E2DC] bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-[#ECE9E2] px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#18181B]">
                CymbalMart Shopping Agent
              </h2>
              <p className="text-xs text-[#71717A]">
                Voice &amp; text refinement for constraints, swaps &amp; guest scaling
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {synthesisSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) stopSpeaking();
                    setVoiceRepliesEnabled(!voiceRepliesEnabled);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    voiceRepliesEnabled
                      ? 'border-[#7C1D3A] bg-[#7C1D3A] text-white'
                      : 'border-[#D4D0C8] bg-[#FAF9F7] text-[#3F3F46] hover:border-[#7C1D3A]/40'
                  }`}
                >
                  {voiceRepliesEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{voiceRepliesEnabled ? 'Voice On' : 'Voice Off'}</span>
                </button>
              )}
              <span className="hidden sm:inline text-xs font-mono text-[#71717A] tabular-nums">
                {catalog.length} SKUs
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-[#ECE9E2] bg-[#FAF9F7] px-6 py-3">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onSendPrompt(prompt)}
                className="rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 text-xs font-medium text-[#3F3F46] hover:border-[#7C1D3A]/40 hover:text-[#7C1D3A] transition-colors whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-6 max-h-[580px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex items-center gap-2 text-[11px] text-[#71717A]">
                  <span className="font-medium text-[#3F3F46]">
                    {msg.role === 'user' ? brief.hostName || 'Host' : 'CymbalMart Agent'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                  {msg.role === 'agent' && synthesisSupported && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => (isSpeaking ? stopSpeaking() : speak(msg.text))}
                        className="inline-flex items-center gap-1 text-[#52525B] hover:text-[#7C1D3A] transition-colors"
                        aria-label={isSpeaking ? 'Stop speaking reply' : 'Speak agent reply aloud'}
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                      </button>
                    </>
                  )}
                </div>

                <div
                  className={`max-w-[94%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#18181B] text-white'
                      : 'border border-[#E5E2DC] bg-[#FAF9F7] text-[#18181B]'
                  }`}
                >
                  <p>{msg.text}</p>

                  {msg.proposal && (
                    <div className="mt-4 overflow-hidden rounded-lg border border-[#E5E2DC] bg-white">
                      <div className="flex items-center justify-between gap-2 border-b border-[#ECE9E2] bg-[#FAF9F7] px-3.5 py-2.5">
                        <span className="text-xs font-semibold text-[#18181B] tabular-nums truncate">
                          {msg.proposal.summary}
                        </span>
                        <button
                          type="button"
                          disabled={msg.applied}
                          onClick={() => onApplyProposal(msg.id, msg.proposal!)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            msg.applied
                              ? 'bg-[#EFF5F1] text-[#2E5A3E]'
                              : msg.proposal.mode === 'remove'
                                ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                                : 'bg-[#7C1D3A] text-white hover:bg-[#64162E]'
                          }`}
                        >
                          {msg.applied ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Applied</span>
                            </>
                          ) : msg.proposal.mode === 'remove' ? (
                            <span>Confirm Removal</span>
                          ) : msg.proposal.mode === 'merge' ? (
                            <span>Add to List</span>
                          ) : (
                            <span>Apply to List</span>
                          )}
                        </button>
                      </div>

                      <div className="divide-y divide-[#ECE9E2]">
                        {msg.proposal.items.map((entry) => (
                          <div
                            key={entry.product.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => onInspectProduct(entry.product)}
                                className="font-semibold text-[#18181B] hover:text-[#7C1D3A] hover:underline text-left truncate block max-w-full"
                              >
                                {entry.product.name}
                              </button>
                              <p className="text-[11px] text-[#71717A] mt-0.5">{entry.reason}</p>
                            </div>
                            <div className="text-right shrink-0 font-mono tabular-nums">
                              <span className="text-[#52525B]">{entry.quantity}×</span>{' '}
                              <span className="font-medium text-[#18181B]">
                                ${(entry.product.price * entry.quantity).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={threadEndRef} />
          </div>

          <div className="border-t border-[#ECE9E2] bg-white p-4 space-y-2">
            {(isListening || interimTranscript || voiceNotice || !recognitionSupported) && (
              <div className="flex items-center justify-between gap-2 text-xs">
                {isListening ? (
                  <p className="font-medium text-[#7C1D3A] truncate">
                    Listening: {interimTranscript || 'Speak your party request...'}
                  </p>
                ) : voiceNotice ? (
                  <p className="text-[#B45309] truncate">{voiceNotice}</p>
                ) : (
                  <p className="text-[#71717A]">
                    Browser voice input unavailable — manual text input fallback active below.
                  </p>
                )}
                {voiceNotice && (
                  <button
                    type="button"
                    onClick={clearVoiceNotice}
                    className="text-[#71717A] hover:text-[#18181B] shrink-0"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAgentMicToggle}
                disabled={!recognitionSupported}
                title={
                  !recognitionSupported
                    ? 'Speech recognition unsupported — use text box'
                    : isListening
                      ? 'Stop voice input'
                      : 'Speak to Shopping Agent'
                }
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors shrink-0 ${
                  !recognitionSupported
                    ? 'border-[#ECE9E2] bg-[#FAF9F7] text-[#A1A1AA] cursor-not-allowed'
                    : isListening
                      ? 'border-[#7C1D3A] bg-[#7C1D3A] text-white'
                      : 'border-[#D4D0C8] bg-[#FAF9F7] text-[#18181B] hover:border-[#7C1D3A] hover:text-[#7C1D3A]'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isListening
                    ? 'Listening... or type here as manual fallback'
                    : "Speak or type e.g. 'Make it nut-free under $320' or 'Swap coupes'..."
                }
                aria-label="Message CymbalMart Shopping Agent"
                className="flex-1 rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#71717A] focus:border-[#7C1D3A] focus:bg-white focus:outline-none"
              />

              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#18181B] px-4 text-sm font-medium text-white hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Send</span>
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* Step 02 & 03: Editable Shopping List & Live Recalculated Budget Totals */}
        <div className="lg:col-span-6 rounded-2xl border border-[#E5E2DC] bg-white p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#71717A]">Step 02 · Update &amp; Align Budget</p>
              <h2 className="mt-0.5 font-display text-xl font-semibold text-[#18181B]">
                Curated CymbalMart Shopping List
              </h2>
            </div>
            <div className="text-right">
              <span className="font-mono text-2xl font-semibold text-[#18181B] tabular-nums">
                ${subtotal.toFixed(2)}
              </span>
              <p className="text-xs text-[#71717A] font-mono tabular-nums">
                ${perGuest.toFixed(2)} / guest
              </p>
            </div>
          </div>

          {/* Budget Alignment Gauge */}
          <div className="border-t border-b border-[#ECE9E2] py-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#52525B]">
                Budget Cap (${brief.budget.toFixed(0)} target)
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  overBudget ? 'text-[#B91C1C]' : 'text-[#2E5A3E]'
                }`}
              >
                {overBudget
                  ? `Over budget by $${Math.abs(budgetDelta).toFixed(2)}`
                  : `Aligned · $${budgetDelta.toFixed(2)} remaining`}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ECE9E2]">
              <div
                className={`h-full transition-all duration-200 ${
                  overBudget ? 'bg-[#B91C1C]' : 'bg-[#7C1D3A]'
                }`}
                style={{ width: `${budgetRatio}%` }}
              />
            </div>
            {overBudget && cart.length > 0 && (
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-xs text-[#71717A]">
                  One click to swap higher-tier items and fit inside ${brief.budget}.
                </p>
                <button
                  type="button"
                  onClick={() => onSendPrompt('Trim my bag to stay under budget')}
                  className="rounded-md bg-[#7C1D3A]/10 px-3 py-1.5 text-xs font-medium text-[#7C1D3A] hover:bg-[#7C1D3A]/15 transition-colors whitespace-nowrap shrink-0"
                >
                  Auto-Trim to ${brief.budget}
                </button>
              </div>
            )}
          </div>

          {/* Category Summary */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-3">
            {CATALOG_CATEGORIES.map((category) => {
              const catTotal = cart
                .filter((c) => c.product.category === category)
                .reduce((s, c) => s + c.product.price * c.quantity, 0);
              return (
                <div key={category} className="flex items-center justify-between gap-2 py-0.5">
                  <span className={catTotal > 0 ? 'text-[#18181B] font-medium truncate' : 'text-[#A1A1AA] truncate'}>
                    {category.split(' & ')[0]}
                  </span>
                  <span className="font-mono tabular-nums text-[#52525B]">
                    ${catTotal.toFixed(0)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Inline Add-to-List Toolbar */}
          <div className="border-t border-[#ECE9E2] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-xs font-medium text-[#52525B]">
                Line Items ({cart.length})
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddPanelMode(addPanelMode === 'catalog' ? 'none' : 'catalog')}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    addPanelMode === 'catalog'
                      ? 'border-[#7C1D3A] bg-[#7C1D3A]/10 text-[#7C1D3A]'
                      : 'border-[#D4D0C8] bg-[#FAF9F7] text-[#18181B] hover:bg-white'
                  }`}
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Catalog Item</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddPanelMode(addPanelMode === 'custom' ? 'none' : 'custom')}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    addPanelMode === 'custom'
                      ? 'border-[#7C1D3A] bg-[#7C1D3A]/10 text-[#7C1D3A]'
                      : 'border-[#D4D0C8] bg-[#FAF9F7] text-[#18181B] hover:bg-white'
                  }`}
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Custom Item</span>
                </button>
              </div>
            </div>

            {/* Inline Catalog Quick-Add Form */}
            {addPanelMode === 'catalog' && (
              <form
                onSubmit={handleCatalogAddSubmit}
                className="mb-4 flex flex-col gap-2 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-3 sm:flex-row sm:items-center"
              >
                <select
                  value={selectedCatalogId}
                  onChange={(e) => setSelectedCatalogId(e.target.value)}
                  aria-label="Select CymbalMart catalog item to add"
                  className="flex-1 rounded-lg border border-[#D4D0C8] bg-white px-3 py-1.5 text-xs text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
                >
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — ${item.price.toFixed(2)} ({item.unitLabel})
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={catalogAddQty}
                    onChange={(e) => setCatalogAddQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    aria-label="Quantity to add"
                    className="w-16 rounded-lg border border-[#D4D0C8] bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#7C1D3A] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#7C1D3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#64162E] transition-colors whitespace-nowrap"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            {/* Inline Custom Item Form */}
            {addPanelMode === 'custom' && (
              <form
                onSubmit={handleCustomAddSubmit}
                className="mb-4 grid gap-2 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-3 sm:grid-cols-12"
              >
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Custom item (e.g., Bakery Cake, Fresh Florals)"
                  aria-label="Custom item name"
                  className="sm:col-span-6 rounded-lg border border-[#D4D0C8] bg-white px-3 py-1.5 text-xs text-[#18181B] focus:border-[#7C1D3A] focus:outline-none"
                />
                <div className="relative sm:col-span-3">
                  <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[#71717A]">
                    $
                  </span>
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.5"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    aria-label="Custom item unit price"
                    className="w-full rounded-lg border border-[#D4D0C8] bg-white pl-6 pr-2 py-1.5 font-mono text-xs tabular-nums focus:border-[#7C1D3A] focus:outline-none"
                  />
                </div>
                <input
                  type="number"
                  required
                  min={1}
                  max={50}
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                  aria-label="Custom item quantity"
                  className="sm:col-span-1 rounded-lg border border-[#D4D0C8] bg-white px-2 py-1.5 font-mono text-xs tabular-nums focus:border-[#7C1D3A] focus:outline-none"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 rounded-lg bg-[#7C1D3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#64162E] transition-colors whitespace-nowrap"
                >
                  Add
                </button>
              </form>
            )}

            {cart.length === 0 ? (
              <p className="rounded-lg bg-[#FAF9F7] px-4 py-8 text-center text-xs text-[#71717A]">
                Your shopping list is empty. Add items above or click “Curate CymbalMart List”.
              </p>
            ) : (
              <div className="divide-y divide-[#ECE9E2] max-h-[320px] overflow-y-auto pr-1">
                {cart.map((entry) => {
                  const altProduct = entry.product.alternativeId
                    ? catalog.find((c) => c.id === entry.product.alternativeId)
                    : undefined;
                  const altQty = altProduct ? calculateRecommendedQuantity(altProduct, brief.guests) : 0;
                  const currentLineTotal = entry.product.price * entry.quantity;
                  const altLineTotal = altProduct ? altProduct.price * altQty : 0;
                  const deltaSavings = currentLineTotal - altLineTotal;

                  return (
                    <div key={entry.product.id} className="py-3 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[11px] text-[#71717A]">
                            <span>{entry.product.aisle}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              ${entry.product.price.toFixed(2)} / {entry.product.unitLabel}
                            </span>
                          </div>
                          {entry.product.isCustom ? (
                            <p className="mt-0.5 text-sm font-semibold text-[#18181B] truncate">
                              {entry.product.name}
                            </p>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onInspectProduct(entry.product)}
                              className="mt-0.5 text-sm font-semibold text-[#18181B] hover:text-[#7C1D3A] text-left block max-w-full truncate"
                            >
                              {entry.product.name}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-sm font-medium text-[#18181B] tabular-nums">
                            ${currentLineTotal.toFixed(2)}
                          </span>
                          <div className="flex items-center rounded-md border border-[#E5E2DC] bg-[#FAF9F7]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(entry.product.id, entry.quantity - 1)}
                              className="flex h-7 w-7 items-center justify-center text-[#52525B] hover:text-[#18181B]"
                              aria-label={`Decrease ${entry.product.name}`}
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={99}
                              value={entry.quantity}
                              onChange={(e) => {
                                const parsed = parseInt(e.target.value, 10);
                                if (!Number.isNaN(parsed)) {
                                  onUpdateQty(entry.product.id, Math.min(99, Math.max(0, parsed)));
                                }
                              }}
                              aria-label={`Quantity for ${entry.product.name}`}
                              className="w-8 bg-transparent text-center font-mono text-xs tabular-nums focus:outline-none"
                            />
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
                            className="flex h-7 w-7 items-center justify-center text-[#71717A] hover:text-[#B91C1C]"
                            aria-label={`Remove ${entry.product.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {altProduct && !cart.some((c) => c.product.id === altProduct.id) && (
                        <button
                          type="button"
                          onClick={() => onSwapItem(entry.product.id, altProduct)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#52525B] hover:text-[#7C1D3A] transition-colors"
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                          <span>
                            Swap to {altProduct.name} ({altQty}× = ${altLineTotal.toFixed(0)}
                            {deltaSavings > 0
                              ? `, saves $${deltaSavings.toFixed(0)}`
                              : deltaSavings < 0
                                ? `, +$${Math.abs(deltaSavings).toFixed(0)}`
                                : ''}
                            )
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Recalculated Totals Summary */}
          <div className="rounded-xl border border-[#ECE9E2] bg-[#FAF9F7] p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-[#52525B]">
              <span>List Subtotal ({cart.reduce((s, c) => s + c.quantity, 0)} packs)</span>
              <span className="font-mono font-medium text-[#18181B] tabular-nums">
                ${subtotal.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-[#52525B]">
              <span>Estimated Delivery ({subtotal >= 200 || subtotal === 0 ? 'Complimentary' : 'Free over $200 or Pickup'})</span>
              <span className="font-mono tabular-nums">${estimatedDelivery.toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-t border-[#E5E2DC] pt-2 text-sm font-semibold text-[#18181B]">
              <span>Projected Total</span>
              <span className="font-mono tabular-nums">${projectedTotal.toFixed(2)}</span>
            </div>
          </div>

          {/* Step 03 Finalize & Checkout CTA */}
          {cart.length > 0 && (
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => onOpenBag(false)}
                className="rounded-lg border border-[#D4D0C8] bg-white px-4 py-2.5 text-sm font-medium text-[#18181B] hover:bg-[#FAF9F7] transition-colors whitespace-nowrap"
              >
                Review Bag
              </button>
              <button
                type="button"
                onClick={() => onOpenBag(true)}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#7C1D3A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#64162E] transition-colors whitespace-nowrap"
              >
                <span>Refine &amp; Checkout · ${projectedTotal.toFixed(2)}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
