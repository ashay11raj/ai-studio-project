import {
  AgentMessage,
  AgentProposalItem,
  CartItem,
  CatalogItem,
  EventConstraint,
  PartyBrief,
  PartyType,
  ProductCategory,
  VibeStyle,
} from '../types/party';
import { CONSTRAINT_LABELS, PARTY_TYPE_LABELS, VIBE_STYLE_LABELS } from '../data/catalog';

export function calculateRecommendedQuantity(item: CatalogItem, guests: number): number {
  if (item.scalingMode === 'per-guest') {
    return Math.max(1, Math.ceil(guests / item.servesGuests));
  }
  if (item.scalingMode === 'per-table') {
    return Math.max(1, Math.ceil(guests / 14));
  }
  return guests >= 38 && item.id !== 'dl-balloon-garland' && item.id !== 'pf-conversation-deck' ? 2 : 1;
}

export function extractConstraintsFromText(text: string): EventConstraint[] {
  const found = new Set<EventConstraint>();
  if (/\b(shatterproof|kid|kids|children|plastic|tritan|unbreakable|pool|patio)\b/i.test(text)) {
    found.add('shatterproof');
  }
  if (/\b(zero[- ]?cleanup|disposable|compostable|paper|quick cleanup|easy cleanup|no dishes)\b/i.test(text)) {
    found.add('zero-cleanup');
  }
  if (/\b(outdoor|patio|rooftop|garden|wind|terrace|backyard|courtyard)\b/i.test(text)) {
    found.add('outdoor-ready');
  }
  if (/\b(mocktail|zero[- ]?proof|non[- ]?alcoholic|alcohol[- ]?free|spritz|punch|lemonade|tea)\b/i.test(text)) {
    found.add('mocktail-friendly');
  }
  if (/\b(allergen|nut[- ]?free|gluten[- ]?free|vegan|dairy[- ]?free|dietary|kosher|halal|separate)\b/i.test(text)) {
    found.add('allergen-safe');
  }
  if (/\b(eco|sustainable|organic|beeswax|reusable)\b/i.test(text)) {
    found.add('eco-friendly');
  }
  return Array.from(found);
}

function getEffectiveConstraints(brief: PartyBrief): EventConstraint[] {
  const fromText = extractConstraintsFromText(brief.specialRequests || '');
  const merged = new Set<EventConstraint>([...brief.constraints, ...fromText]);
  if (brief.ecoPreferred) merged.add('eco-friendly');
  return Array.from(merged);
}

function scoreCatalogItem(item: CatalogItem, brief: PartyBrief, activeConstraints: EventConstraint[]): number {
  let score = 0;
  if (item.partyTypes.includes(brief.partyType)) score += 32;
  if (item.vibes.includes(brief.vibe)) score += 28;
  if (brief.ecoPreferred && item.ecoFriendly) score += 12;

  // Constraint alignment boost
  for (const constraint of activeConstraints) {
    if (item.tags.includes(constraint)) {
      score += 24;
    }
  }

  // Penalize fragile glass/ceramic when shatterproof or zero-cleanup is explicitly requested
  if (activeConstraints.includes('shatterproof') && !item.tags.includes('shatterproof')) {
    if (item.id === 'gb-fluted-coupes' || item.id === 'tw-stoneware-plates') {
      score -= 35;
    }
  }
  if (activeConstraints.includes('zero-cleanup') && !item.tags.includes('zero-cleanup')) {
    if (item.id === 'tw-stoneware-plates' || item.id === 'tw-linen-napkins-sage') {
      score -= 30;
    }
  }

  if (item.priorityTier === 'essential') score += 10;
  if (item.priorityTier === 'elevated') score += 8;
  if (item.priorityTier === 'signature') score += 10;

  if (
    (brief.partyType === 'cocktail' || brief.partyType === 'rooftop' || brief.guests >= 20) &&
    item.id === 'tw-bamboo-plates'
  ) {
    score += 15;
  }
  if (brief.partyType === 'dinner' && !activeConstraints.includes('zero-cleanup') && item.id === 'tw-stoneware-plates') {
    score += 18;
  }
  return score;
}

export function buildCuratedBasket(
  brief: PartyBrief,
  catalog: CatalogItem[],
  preferredCategory?: ProductCategory
): { items: AgentProposalItem[]; totalCost: number; note: string; matchedConstraints: EventConstraint[] } {
  const activeConstraints = getEffectiveConstraints(brief);
  const categoriesOrder: ProductCategory[] = preferredCategory
    ? [preferredCategory]
    : ['Tableware', 'Glassware & Bar', 'Decor & Lighting', 'Grazing & Serveware', 'Paper & Favors'];

  const selected: AgentProposalItem[] = [];

  for (const cat of categoriesOrder) {
    const candidates = catalog
      .filter((item) => item.category === cat && item.inStock)
      .sort((a, b) => scoreCatalogItem(b, brief, activeConstraints) - scoreCatalogItem(a, brief, activeConstraints));

    if (candidates.length === 0) continue;

    const primary = candidates[0];
    const qty = calculateRecommendedQuantity(primary, brief.guests);
    selected.push({
      product: primary,
      quantity: qty,
      reason: buildItemReason(primary, qty, brief, activeConstraints),
    });

    if (cat === 'Tableware' || cat === 'Glassware & Bar' || cat === 'Decor & Lighting') {
      const secondary = candidates.find(
        (c) =>
          c.id !== primary.id &&
          !(primary.svgMotif === 'plate' && c.svgMotif === 'plate') &&
          !(primary.svgMotif === 'coupe' && c.svgMotif === 'tumbler')
      );
      if (secondary) {
        const secQty = calculateRecommendedQuantity(secondary, brief.guests);
        selected.push({
          product: secondary,
          quantity: secQty,
          reason: buildItemReason(secondary, secQty, brief, activeConstraints),
        });
      }
    }
  }

  let totalCost = selected.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
  let trimmedNote = '';

  if (!preferredCategory && totalCost > brief.budget) {
    const swapPairs: [string, string][] = [
      ['tw-stoneware-plates', 'tw-bamboo-plates'],
      ['gb-fluted-coupes', 'gb-shatterproof-tumblers'],
      ['dl-brass-candlesticks', 'dl-votive-tea-lights'],
      ['dl-cordless-lamps', 'dl-votive-tea-lights'],
      ['tw-linen-napkins-sage', 'tw-cocktail-napkins-garnet'],
      ['gs-olivewood-board', 'gs-ceramic-dip-set'],
    ];

    for (const [expensiveId, budgetId] of swapPairs) {
      if (totalCost <= brief.budget) break;
      const idx = selected.findIndex((s) => s.product.id === expensiveId);
      const replacement = catalog.find((c) => c.id === budgetId);
      if (idx !== -1 && replacement && !selected.some((s) => s.product.id === budgetId)) {
        const newQty = calculateRecommendedQuantity(replacement, brief.guests);
        selected[idx] = {
          product: replacement,
          quantity: newQty,
          reason: `Budget-aligned CymbalMart swap covering ${brief.guests} guests within your $${brief.budget} cap.`,
        };
        totalCost = selected.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
        trimmedNote = 'Swapped select signature pieces for value alternatives to honor your budget.';
      }
    }

    const trimPriorityIds = [
      'pf-botanical-favors',
      'pf-conversation-deck',
      'gs-tiered-stand',
      'tw-linen-runner',
      'dl-cordless-lamps',
      'gb-ice-bucket',
    ];
    for (const id of trimPriorityIds) {
      if (totalCost <= brief.budget) break;
      const idx = selected.findIndex((s) => s.product.id === id);
      if (idx !== -1 && selected.length > 4) {
        selected.splice(idx, 1);
        totalCost = selected.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
        trimmedNote = 'Prioritized core tableware, glassware, and lighting to keep your total under budget.';
      }
    }
  }

  return {
    items: selected,
    totalCost,
    note: trimmedNote,
    matchedConstraints: activeConstraints,
  };
}

function buildItemReason(
  item: CatalogItem,
  qty: number,
  brief: PartyBrief,
  activeConstraints: EventConstraint[]
): string {
  const matchedTag = activeConstraints.find((c) => item.tags.includes(c));
  const constraintNote = matchedTag ? ` Matches ${CONSTRAINT_LABELS[matchedTag].toLowerCase()}.` : '';
  const totalCovered = qty * item.servesGuests;

  if (item.scalingMode === 'per-guest') {
    return `${qty} × ${item.unitLabel} covers ${totalCovered} guests.${constraintNote}`;
  }
  if (item.scalingMode === 'per-table') {
    return `Sized for ${brief.guests} guests across ${qty} ${qty === 1 ? 'zone' : 'zones'}.${constraintNote}`;
  }
  return `Anchors your ${PARTY_TYPE_LABELS[brief.partyType].toLowerCase()}.${constraintNote}`;
}

function parsePartyType(text: string): PartyType | undefined {
  if (/\b(cocktail|soiree|soirée|drinks|aperitif|happy hour)\b/i.test(text)) return 'cocktail';
  if (/\b(dinner|sit-down|supper|feast|harvest)\b/i.test(text)) return 'dinner';
  if (/\b(brunch|morning|mimosa|tea|courtyard)\b/i.test(text)) return 'brunch';
  if (/\b(birthday|bday|milestone|30th|40th|25th|bash)\b/i.test(text)) return 'birthday';
  if (/\b(shower|bridal|baby|engagement)\b/i.test(text)) return 'shower';
  if (/\b(rooftop|patio|terrace|balcony|mixer|outdoor)\b/i.test(text)) return 'rooftop';
  return undefined;
}

function parseVibe(text: string): VibeStyle | undefined {
  if (/\b(botanical|garden|sage|eucalyptus|greenery|floral|plant)\b/i.test(text)) return 'botanical-garden';
  if (/\b(velvet|midnight|dark|moody|evening|glam|garnet|burgundy)\b/i.test(text)) return 'midnight-velvet';
  if (/\b(citrus|bright|summer|sunny|vibrant|yellow|terrace)\b/i.test(text)) return 'sunlit-citrus';
  if (/\b(minimal|linen|neutral|alabaster|stoneware|clean|scandi)\b/i.test(text)) return 'minimalist-linen';
  return undefined;
}

function parseCategoryKeyword(text: string): ProductCategory | undefined {
  if (/\b(plate|napkin|cutlery|fork|spoon|tableware|runner|linen)\b/i.test(text)) return 'Tableware';
  if (/\b(glass|coupe|tumbler|bar|drink|dispenser|ice|coaster|carafe)\b/i.test(text)) return 'Glassware & Bar';
  if (/\b(light|candle|lamp|balloon|arch|garland|decor|votive)\b/i.test(text)) return 'Decor & Lighting';
  if (/\b(board|grazing|cheese|bowl|stand|serve|platter|pastry)\b/i.test(text)) return 'Grazing & Serveware';
  if (/\b(favor|place card|menu|paper|card|game|prompt|conversation|label)\b/i.test(text)) return 'Paper & Favors';
  return undefined;
}

export function processAgentPrompt(
  rawInput: string,
  currentBrief: PartyBrief,
  currentCart: CartItem[],
  catalog: CatalogItem[]
): { updatedBrief: PartyBrief; reply: AgentMessage } {
  const text = rawInput.trim();
  const lower = text.toLowerCase();

  const updatedBrief: PartyBrief = { ...currentBrief };

  const guestMatch = text.match(/(\d{1,3})\s*(guests?|people|ppl|friends|attendees|persons?)/i);
  if (guestMatch) {
    updatedBrief.guests = Math.min(120, Math.max(4, parseInt(guestMatch[1], 10)));
  }

  const budgetMatch = text.match(/(?:under|budget|max|around|for|within)\s*\$?\s*(\d{2,4})|\$\s*(\d{2,4})/i);
  if (budgetMatch) {
    const val = parseInt(budgetMatch[1] || budgetMatch[2], 10);
    if (val >= 50 && val <= 5000) {
      updatedBrief.budget = val;
    }
  }

  const parsedParty = parsePartyType(text);
  if (parsedParty) updatedBrief.partyType = parsedParty;

  const parsedVibe = parseVibe(text);
  if (parsedVibe) updatedBrief.vibe = parsedVibe;

  const newConstraints = extractConstraintsFromText(text);
  if (newConstraints.length > 0) {
    updatedBrief.constraints = Array.from(new Set([...updatedBrief.constraints, ...newConstraints]));
    if (newConstraints.includes('eco-friendly')) {
      updatedBrief.ecoPreferred = true;
    }
  }

  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const currentTotal = currentCart.reduce((s, c) => s + c.product.price * c.quantity, 0);

  // Intent 1: Remove / Drop items from current bag
  if (/\b(remove|drop|delete|skip|no|without)\b/i.test(lower) && currentCart.length > 0 && !/\bplan\b/i.test(lower)) {
    const targetCategory = parseCategoryKeyword(lower);
    const matching = currentCart.filter((item) => {
      if (targetCategory && item.product.category === targetCategory) return true;
      const words = lower.split(/\s+/).filter((w) => w.length > 3);
      return words.some((w) => item.product.name.toLowerCase().includes(w));
    });

    if (matching.length > 0) {
      const savings = matching.reduce((s, c) => s + c.product.price * c.quantity, 0);
      return {
        updatedBrief,
        reply: {
          id: `msg-${Date.now()}`,
          role: 'agent',
          timestamp: nowStr,
          text: `Found ${matching.length} matching ${matching.length === 1 ? 'item' : 'items'} in your CymbalMart bag. Removing ${matching
            .map((m) => m.product.name)
            .join(', ')} saves $${savings.toFixed(2)} and brings your bag to $${(currentTotal - savings).toFixed(2)}.`,
          proposal: {
            summary: `Remove ${matching.length} item${matching.length === 1 ? '' : 's'} · Save $${savings.toFixed(2)}`,
            mode: 'remove',
            items: matching.map((m) => ({
              product: m.product,
              quantity: m.quantity,
              reason: `Currently ${m.quantity} × $${m.product.price} in bag.`,
            })),
            removeIds: matching.map((m) => m.product.id),
            totalCost: currentTotal - savings,
          },
        },
      };
    }
  }

  // Intent 2: Trim / Optimize existing bag to fit under budget OR enforce constraint swap
  if (
    (/\b(trim|cheaper|reduce|cut cost|fit budget|over budget|under budget|save money)\b/i.test(lower) ||
      (newConstraints.length > 0 && !/\b(add|include|plan|curate|build)\b/i.test(lower))) &&
    currentCart.length > 0
  ) {
    const curated = buildCuratedBasket(updatedBrief, catalog);
    const constraintSummary =
      curated.matchedConstraints.length > 0
        ? ` Honoring: ${curated.matchedConstraints.map((c) => CONSTRAINT_LABELS[c]).join(', ')}.`
        : '';

    return {
      updatedBrief,
      reply: {
        id: `msg-${Date.now()}`,
        role: 'agent',
        timestamp: nowStr,
        text: `Adjusted your ${PARTY_TYPE_LABELS[updatedBrief.partyType]} shopping list for ${updatedBrief.guests} guests to $${curated.totalCost.toFixed(2)} (budget cap: $${updatedBrief.budget}).${constraintSummary} ${curated.note}`,
        proposal: {
          summary: `Refined ${updatedBrief.guests}-guest plan · $${curated.totalCost.toFixed(2)}`,
          mode: 'replace',
          items: curated.items,
          totalCost: curated.totalCost,
        },
      },
    };
  }

  // Intent 3: Add specific category or item to existing bag
  if (/\b(add|include|need more|more|extra|recommend)\b/i.test(lower) && !/\bplan\b/i.test(lower)) {
    const targetCategory = parseCategoryKeyword(lower);
    const activeConstraints = getEffectiveConstraints(updatedBrief);
    const matchingCatalog = catalog.filter((item) => {
      if (!item.inStock) return false;
      if (currentCart.some((c) => c.product.id === item.id)) return false;
      if (targetCategory && item.category === targetCategory) return true;
      const keywords = lower.replace(/\b(add|include|more|extra|some|please|with|and|to|my|bag)\b/g, '').trim().split(/\s+/);
      return keywords.some(
        (kw) =>
          kw.length >= 4 &&
          (item.name.toLowerCase().includes(kw) ||
            item.description.toLowerCase().includes(kw) ||
            item.material.toLowerCase().includes(kw))
      );
    });

    if (matchingCatalog.length > 0) {
      const picked = matchingCatalog
        .sort((a, b) => scoreCatalogItem(b, updatedBrief, activeConstraints) - scoreCatalogItem(a, updatedBrief, activeConstraints))
        .slice(0, 3)
        .map((product) => {
          const quantity = calculateRecommendedQuantity(product, updatedBrief.guests);
          return {
            product,
            quantity,
            reason: buildItemReason(product, quantity, updatedBrief, activeConstraints),
          };
        });
      const addCost = picked.reduce((s, i) => s + i.product.price * i.quantity, 0);

      return {
        updatedBrief,
        reply: {
          id: `msg-${Date.now()}`,
          role: 'agent',
          timestamp: nowStr,
          text: `Selected ${picked.length} CymbalMart catalog additions scaled for ${updatedBrief.guests} guests (+$${addCost.toFixed(2)}).`,
          proposal: {
            summary: `Add ${picked.length} item${picked.length === 1 ? '' : 's'} · +$${addCost.toFixed(2)}`,
            mode: 'merge',
            items: picked,
            totalCost: addCost,
          },
        },
      };
    }
  }

  // Intent 4: Rescale existing cart if user only changed guest count
  if (guestMatch && currentCart.length > 0 && !parsedParty && !parsedVibe && !/\b(plan|curate|create|build|new)\b/i.test(lower)) {
    const rescaled: AgentProposalItem[] = currentCart.map((c) => {
      const newQty = calculateRecommendedQuantity(c.product, updatedBrief.guests);
      return {
        product: c.product,
        quantity: newQty,
        reason:
          newQty !== c.quantity
            ? `Scaled from ${c.quantity} to ${newQty} packs for ${updatedBrief.guests} guests.`
            : `Already sized right at ${newQty} for ${updatedBrief.guests} guests.`,
      };
    });
    const newTotal = rescaled.reduce((s, i) => s + i.product.price * i.quantity, 0);

    return {
      updatedBrief,
      reply: {
        id: `msg-${Date.now()}`,
        role: 'agent',
        timestamp: nowStr,
        text: `Updated guest count to ${updatedBrief.guests} and rescaled pack quantities across your ${currentCart.length} bag items ($${newTotal.toFixed(2)} total).`,
        proposal: {
          summary: `Rescaled for ${updatedBrief.guests} guests · $${newTotal.toFixed(2)}`,
          mode: 'replace',
          items: rescaled,
          totalCost: newTotal,
        },
      },
    };
  }

  // Default / Full Plan Curation Intent
  const curated = buildCuratedBasket(updatedBrief, catalog);
  const delta = updatedBrief.budget - curated.totalCost;
  const budgetPhrase =
    delta >= 0
      ? `$${delta.toFixed(2)} under your $${updatedBrief.budget} budget`
      : `$${Math.abs(delta).toFixed(2)} above your $${updatedBrief.budget} budget`;

  const constraintNote =
    curated.matchedConstraints.length > 0
      ? ` Applied constraints: ${curated.matchedConstraints.map((c) => CONSTRAINT_LABELS[c]).join(', ')}.`
      : '';

  return {
    updatedBrief,
    reply: {
      id: `msg-${Date.now()}`,
      role: 'agent',
      timestamp: nowStr,
      text: `Curated a CymbalMart ${PARTY_TYPE_LABELS[updatedBrief.partyType]} list for ${updatedBrief.guests} guests (${VIBE_STYLE_LABELS[updatedBrief.vibe]}). Total is $${curated.totalCost.toFixed(2)} — ${budgetPhrase}.${constraintNote}${curated.note ? ' ' + curated.note : ''}`,
      briefSnapshot: { ...updatedBrief },
      proposal: {
        summary: `${PARTY_TYPE_LABELS[updatedBrief.partyType]} · ${updatedBrief.guests} guests · $${curated.totalCost.toFixed(2)}`,
        mode: 'replace',
        items: curated.items,
        totalCost: curated.totalCost,
      },
    },
  };
}
