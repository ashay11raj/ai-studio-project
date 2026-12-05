import { CartItem, CatalogItem, ConfirmedOrder, PartyBrief } from '../types/party';
import { PARTY_TYPE_LABELS } from '../data/catalog';
import { calculateRecommendedQuantity, extractConstraintsFromText } from './shoppingAgent';

export type AssistantActionType = 'open-bag' | 'open-checkout' | 'trim-budget' | 'go-catalog';

export interface AssistantProductMatch {
  product: CatalogItem;
  recommendedQty: number;
}

export interface AssistantChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  timestamp: string;
  products?: AssistantProductMatch[];
  action?: {
    label: string;
    type: AssistantActionType;
  };
}

export interface AssistantContext {
  catalog: CatalogItem[];
  cart: CartItem[];
  brief: PartyBrief;
  confirmedOrder: ConfirmedOrder | null;
}

export type AssistantListMutation =
  | { type: 'add-product'; product: CatalogItem; quantity: number }
  | { type: 'set-qty'; productId: string; quantity: number }
  | { type: 'remove-product'; productId: string }
  | { type: 'update-budget'; budget: number }
  | { type: 'update-guests'; guests: number };

export interface AssistantReplyResult {
  message: AssistantChatMessage;
  mutation?: AssistantListMutation;
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function findMatchingProducts(query: string, catalog: CatalogItem[]): CatalogItem[] {
  const cleaned = query
    .toLowerCase()
    .replace(
      /\b(where|find|show|need|want|have|do|you|sell|carry|looking|for|some|any|price|cost|of|the|a|an|is|are|aisle|in|cymbalmart|with|my|party|add|remove|delete|drop|set|update|change|packs?|sets?|units?|to|from|bag|list|shopping)\b/g,
      ' '
    )
    .trim();

  const tokens = cleaned.split(/\s+/).filter((t) => t.length >= 3);
  if (tokens.length === 0) return [];

  const scored = catalog
    .map((item) => {
      const haystack = `${item.name} ${item.category} ${item.brand} ${item.material} ${item.description} ${item.aisle} ${item.tags.join(' ')}`.toLowerCase();
      let hits = 0;
      for (const token of tokens) {
        const stem = token.endsWith('s') && token.length > 4 ? token.slice(0, -1) : token;
        if (haystack.includes(token) || haystack.includes(stem)) {
          hits += 1;
        }
      }
      return { item, hits };
    })
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  return scored.slice(0, 3).map((s) => s.item);
}

function formatBudgetRecalcSummary(subtotal: number, budget: number, guests: number): string {
  const delta = budget - subtotal;
  const perGuest = subtotal / Math.max(1, guests);
  const status =
    delta >= 0
      ? `$${delta.toFixed(2)} remaining under your $${budget.toFixed(0)} budget`
      : `$${Math.abs(delta).toFixed(2)} over your $${budget.toFixed(0)} budget`;
  return `Updated total: $${subtotal.toFixed(2)} ($${perGuest.toFixed(2)}/guest) · ${status}.`;
}

export function createInitialAssistantMessages(): AssistantChatMessage[] {
  return [
    {
      id: 'cymbal-assistant-welcome',
      role: 'assistant',
      timestamp: 'Now',
      text: 'Hello! I am CymbalMart Assistant. Ask me to update your shopping list ("add 2 coasters", "remove candles", "set budget to $500"), check aisles & pricing, or explain delivery and pickup—no API key required.',
    },
  ];
}

export function generateCymbalAssistantReply(
  rawInput: string,
  ctx: AssistantContext
): AssistantReplyResult {
  const text = rawInput.trim();
  const lower = text.toLowerCase();
  const timestamp = formatTimeNow();
  const id = `assistant-${Date.now()}`;

  const subtotal = ctx.cart.reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0);
  const packCount = ctx.cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const budgetDelta = ctx.brief.budget - subtotal;

  // Rule A: Update Budget Cap directly from Assistant
  const budgetUpdateMatch = text.match(
    /(?:update|set|change|make)\s+(?:my\s+)?budget\s*(?:cap|to|at)?\s*\$?\s*(\d{2,4})/i
  );
  if (budgetUpdateMatch) {
    const newBudget = Math.min(5000, Math.max(80, parseInt(budgetUpdateMatch[1], 10)));
    return {
      mutation: { type: 'update-budget', budget: newBudget },
      message: {
        id,
        role: 'assistant',
        timestamp,
        text: `Updated your budget cap to $${newBudget}. ${formatBudgetRecalcSummary(subtotal, newBudget, ctx.brief.guests)}`,
        action:
          newBudget < subtotal
            ? { label: 'Trim List Under Budget', type: 'trim-budget' }
            : { label: 'Open Bag & Totals', type: 'open-bag' },
      },
    };
  }

  // Rule B: Update Guest Count directly from Assistant
  const guestUpdateMatch = text.match(
    /(?:update|set|change)\s+(?:guests?|guest count|headcount)\s*(?:to|at)?\s*(\d{1,3})/i
  );
  if (guestUpdateMatch) {
    const newGuests = Math.min(100, Math.max(4, parseInt(guestUpdateMatch[1], 10)));
    const projectedSubtotal = ctx.cart.reduce((sum, entry) => {
      const nextQty = entry.product.isCustom
        ? entry.quantity
        : calculateRecommendedQuantity(entry.product, newGuests);
      return sum + entry.product.price * nextQty;
    }, 0);

    return {
      mutation: { type: 'update-guests', guests: newGuests },
      message: {
        id,
        role: 'assistant',
        timestamp,
        text: `Updated guest count to ${newGuests} and recalculated pack quantities across your shopping list. ${formatBudgetRecalcSummary(projectedSubtotal, ctx.brief.budget, newGuests)}`,
        action: { label: 'Open Updated Bag', type: 'open-bag' },
      },
    };
  }

  // Rule C: Set / Update Quantity of an existing item in shopping list
  const setQtyMatch = text.match(
    /(?:set|update|change)\s+(?:quantity\s+(?:of|for)\s+)?(.+?)\s+(?:quantity\s+)?to\s+(\d{1,2})\b/i
  );
  if (setQtyMatch && ctx.cart.length > 0) {
    const targetPhrase = setQtyMatch[1].toLowerCase();
    const newQty = Math.min(50, Math.max(0, parseInt(setQtyMatch[2], 10)));
    const cartMatch = ctx.cart.find((c) => {
      const words = targetPhrase.split(/\s+/).filter((w) => w.length >= 3);
      return words.some((w) => c.product.name.toLowerCase().includes(w));
    });

    if (cartMatch) {
      const nextSubtotal =
        subtotal -
        cartMatch.product.price * cartMatch.quantity +
        cartMatch.product.price * newQty;
      return {
        mutation:
          newQty === 0
            ? { type: 'remove-product', productId: cartMatch.product.id }
            : { type: 'set-qty', productId: cartMatch.product.id, quantity: newQty },
        message: {
          id,
          role: 'assistant',
          timestamp,
          text:
            newQty === 0
              ? `Removed ${cartMatch.product.name} from your shopping list. ${formatBudgetRecalcSummary(nextSubtotal, ctx.brief.budget, ctx.brief.guests)}`
              : `Updated ${cartMatch.product.name} to ${newQty}× ($${(cartMatch.product.price * newQty).toFixed(2)}). ${formatBudgetRecalcSummary(nextSubtotal, ctx.brief.budget, ctx.brief.guests)}`,
          action: { label: 'View Shopping Bag', type: 'open-bag' },
        },
      };
    }
  }

  // Rule D: Remove item from shopping list
  if (/^(?:remove|delete|drop)\b/i.test(lower) && ctx.cart.length > 0) {
    const words = lower
      .replace(/^(?:remove|delete|drop)\s+(?:the\s+)?/i, '')
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    const cartMatch = ctx.cart.find((c) =>
      words.some(
        (w) =>
          c.product.name.toLowerCase().includes(w) ||
          c.product.category.toLowerCase().includes(w)
      )
    );
    if (cartMatch) {
      const nextSubtotal = subtotal - cartMatch.product.price * cartMatch.quantity;
      return {
        mutation: { type: 'remove-product', productId: cartMatch.product.id },
        message: {
          id,
          role: 'assistant',
          timestamp,
          text: `Removed ${cartMatch.product.name} (-$${(cartMatch.product.price * cartMatch.quantity).toFixed(2)}) from your shopping list. ${formatBudgetRecalcSummary(nextSubtotal, ctx.brief.budget, ctx.brief.guests)}`,
          action: { label: 'View Shopping Bag', type: 'open-bag' },
        },
      };
    }
  }

  // Rule E: Add item directly to shopping list & recalculate budget totals
  if (/^(?:add|include)\b/i.test(lower)) {
    const qtyMatch = text.match(/\b(\d{1,2})\b/);
    const matches = findMatchingProducts(text, ctx.catalog);
    if (matches.length > 0) {
      const picked = matches[0];
      const qty = qtyMatch
        ? Math.min(20, Math.max(1, parseInt(qtyMatch[1], 10)))
        : calculateRecommendedQuantity(picked, ctx.brief.guests);
      const nextSubtotal = subtotal + picked.price * qty;

      return {
        mutation: { type: 'add-product', product: picked, quantity: qty },
        message: {
          id,
          role: 'assistant',
          timestamp,
          text: `Added ${qty}× ${picked.name} (+$${(picked.price * qty).toFixed(2)}) to your shopping list. ${formatBudgetRecalcSummary(nextSubtotal, ctx.brief.budget, ctx.brief.guests)}`,
          action:
            nextSubtotal > ctx.brief.budget
              ? { label: 'Trim List Under Budget', type: 'trim-budget' }
              : { label: 'View Updated Bag', type: 'open-bag' },
        },
      };
    }
  }

  // Rule 1: Greeting / Help
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|help|what can you do|menu)\b/i.test(lower)) {
    return {
      message: {
        id,
        role: 'assistant',
        timestamp,
        text: 'I can update your shopping list ("add 2 coasters", "remove candles", "set budget to $500"), recalculate totals, locate CymbalMart aisles, and explain free delivery or curbside pickup.',
      },
    };
  }

  // Rule 2: Order status / Tracking
  if (/\b(order|tracking|track|receipt|confirmation|status)\b/i.test(lower)) {
    if (ctx.confirmedOrder) {
      return {
        message: {
          id,
          role: 'assistant',
          timestamp,
          text: `Your CymbalMart order ${ctx.confirmedOrder.orderNumber} is confirmed for ${ctx.confirmedOrder.fulfillmentMethod === 'pickup' ? 'Express Curbside Pickup (220 Lafayette St, Lane 2)' : `courier delivery to ${ctx.confirmedOrder.deliveryAddress}`} ahead of ${ctx.confirmedOrder.eventDate}. Total: $${ctx.confirmedOrder.total.toFixed(2)}.`,
          action: { label: 'View Order Receipt', type: 'open-bag' },
        },
      };
    }
    return {
      message: {
        id,
        role: 'assistant',
        timestamp,
        text:
          ctx.cart.length > 0
            ? `You haven't finalized checkout yet—you currently have ${packCount} packs ($${subtotal.toFixed(2)}) ready in your bag. Open checkout whenever you're ready to choose Curbside Pickup or Delivery.`
            : 'No order has been placed yet. Build your party list in the Planner or Catalog, then proceed to Checkout to receive your confirmation number.',
        action:
          ctx.cart.length > 0
            ? { label: 'Proceed to Checkout', type: 'open-checkout' }
            : { label: 'Browse Catalog', type: 'go-catalog' },
      },
    };
  }

  // Rule 3: Delivery, Shipping, Curbside Pickup & Store Hours
  if (/\b(deliver|delivery|shipping|ship|pickup|curbside|store|hours|location|address|fee)\b/i.test(lower)) {
    const awayFromFree = Math.max(0, 200 - subtotal);
    const shippingStatus =
      subtotal >= 200
        ? 'Your current bag qualifies for complimentary courier delivery!'
        : ctx.cart.length > 0
          ? `Your bag is $${awayFromFree.toFixed(2)} away from free courier delivery (or choose free 2-hour Curbside Pickup anytime).`
          : 'Orders $200+ ship free via local courier ($18 flat rate below $200).';

    return {
      message: {
        id,
        role: 'assistant',
        timestamp,
        text: `CymbalMart offers Free 2-Hour Express Curbside Pickup at our Flagship (220 Lafayette St, Lane 2, open daily 8 AM–9 PM) and same-day/scheduled courier delivery. ${shippingStatus}`,
        action: ctx.cart.length > 0 ? { label: 'Choose Fulfillment in Bag', type: 'open-checkout' } : undefined,
      },
    };
  }

  // Rule 4: Returns, Exchanges & Breakage Policy
  if (/\b(return|refund|exchange|broken|damage|damaged|warranty|cancel)\b/i.test(lower)) {
    return {
      message: {
        id,
        role: 'assistant',
        timestamp,
        text: 'Unused, unopened CymbalMart party supplies can be returned within 30 days at any pickup lane or via scheduled courier pickup. Glassware and stoneware orders include free instant replacement for any transit breakage.',
      },
    };
  }

  // Rule 5: Bag & Budget Check
  if (/\b(bag|cart|total|budget|cost|spend|expensive|cheaper|trim|per guest)\b/i.test(lower) && !/\b(find|show|where)\b/i.test(lower)) {
    if (ctx.cart.length === 0) {
      return {
        message: {
          id,
          role: 'assistant',
          timestamp,
          text: `Your shopping bag is empty. Your current ${PARTY_TYPE_LABELS[ctx.brief.partyType]} brief targets $${ctx.brief.budget} for ${ctx.brief.guests} guests.`,
          action: { label: 'Browse Catalog', type: 'go-catalog' },
        },
      };
    }

    return {
      message: {
        id,
        role: 'assistant',
        timestamp,
        text: `You have ${ctx.cart.length} line items (${packCount} total packs). ${formatBudgetRecalcSummary(subtotal, ctx.brief.budget, ctx.brief.guests)}`,
        action:
          budgetDelta < 0
            ? { label: 'Ask Agent to Trim Under Budget', type: 'trim-budget' }
            : { label: 'Open Bag & Checkout', type: 'open-bag' },
      },
    };
  }

  // Rule 6: Constraints / Dietary / Safety Recommendations
  const detectedConstraints = extractConstraintsFromText(text);
  if (detectedConstraints.length > 0) {
    const matches = ctx.catalog
      .filter((item) => detectedConstraints.some((c) => item.tags.includes(c)))
      .slice(0, 3)
      .map((product) => ({
        product,
        recommendedQty: calculateRecommendedQuantity(product, ctx.brief.guests),
      }));

    if (matches.length > 0) {
      return {
        message: {
          id,
          role: 'assistant',
          timestamp,
          text: `Here are top CymbalMart picks matching your requirements, scaled for ${ctx.brief.guests} guests:`,
          products: matches,
        },
      };
    }
  }

  // Rule 7: Direct Catalog & Aisle Search
  const catalogMatches = findMatchingProducts(text, ctx.catalog);
  if (catalogMatches.length > 0) {
    return {
      message: {
        id,
        role: 'assistant',
        timestamp,
        text: `I found ${catalogMatches.length} matching item${catalogMatches.length === 1 ? '' : 's'} in stock at CymbalMart (scaled for ${ctx.brief.guests} guests):`,
        products: catalogMatches.map((product) => ({
          product,
          recommendedQty: calculateRecommendedQuantity(product, ctx.brief.guests),
        })),
      },
    };
  }

  // Rule 8: Helpful Rule-Based Fallback
  return {
    message: {
      id,
      role: 'assistant',
      timestamp,
      text: 'You can ask me to update your shopping list ("add 2 coasters", "remove candles", "set budget to $500"), check your recalculated budget, or look up aisles and delivery options.',
      action: { label: 'Browse Full Catalog', type: 'go-catalog' },
    },
  };
}
