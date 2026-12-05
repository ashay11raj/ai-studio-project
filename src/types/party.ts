export type PartyType =
  | 'dinner'
  | 'cocktail'
  | 'brunch'
  | 'birthday'
  | 'shower'
  | 'rooftop';

export type VibeStyle =
  | 'minimalist-linen'
  | 'botanical-garden'
  | 'midnight-velvet'
  | 'sunlit-citrus';

export type ProductCategory =
  | 'Tableware'
  | 'Glassware & Bar'
  | 'Decor & Lighting'
  | 'Grazing & Serveware'
  | 'Paper & Favors';

export type EventConstraint =
  | 'shatterproof'
  | 'zero-cleanup'
  | 'outdoor-ready'
  | 'mocktail-friendly'
  | 'allergen-safe'
  | 'eco-friendly';

export type SvgMotif =
  | 'plate'
  | 'napkin'
  | 'cutlery'
  | 'coupe'
  | 'carafe'
  | 'tumbler'
  | 'icebucket'
  | 'candlestick'
  | 'balloon'
  | 'lantern'
  | 'garland'
  | 'board'
  | 'bowl'
  | 'tier'
  | 'invite'
  | 'favor'
  | 'coaster'
  | 'runner';

export interface CatalogItem {
  id: string;
  sku: string;
  aisle: string;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  unitLabel: string;
  servesGuests: number;
  scalingMode: 'per-guest' | 'per-table' | 'flat';
  vibes: VibeStyle[];
  partyTypes: PartyType[];
  tags: EventConstraint[];
  alternativeId?: string;
  ecoFriendly: boolean;
  priorityTier: 'essential' | 'elevated' | 'signature';
  description: string;
  material: string;
  dimensions: string;
  imagePath?: string;
  svgMotif: SvgMotif;
  swatchColors: string[];
  inStock: boolean;
  isCustom?: boolean;
}

export interface PartyBrief {
  partyType: PartyType;
  vibe: VibeStyle;
  guests: number;
  budget: number;
  ecoPreferred: boolean;
  constraints: EventConstraint[];
  specialRequests: string;
  eventDate: string;
  hostName: string;
}

export interface CartItem {
  product: CatalogItem;
  quantity: number;
  addedBy: 'agent' | 'manual';
}

export interface AgentProposalItem {
  product: CatalogItem;
  quantity: number;
  reason: string;
}

export interface AgentProposal {
  summary: string;
  mode: 'replace' | 'merge' | 'remove';
  items: AgentProposalItem[];
  removeIds?: string[];
  totalCost: number;
}

export interface AgentMessage {
  id: string;
  role: 'agent' | 'user';
  text: string;
  timestamp: string;
  briefSnapshot?: Partial<PartyBrief>;
  proposal?: AgentProposal;
  applied?: boolean;
}

export interface SavedPlan {
  id: string;
  title: string;
  subtitle: string;
  brief: PartyBrief;
  items: { productId: string; quantity: number }[];
  createdAt: string;
}

export interface ConfirmedOrder {
  orderNumber: string;
  placedAt: string;
  hostName: string;
  eventDate: string;
  fulfillmentMethod: 'delivery' | 'pickup';
  deliveryAddress: string;
  specialInstructions: string;
  items: CartItem[];
  subtotal: number;
  shipping: number;
  total: number;
}
