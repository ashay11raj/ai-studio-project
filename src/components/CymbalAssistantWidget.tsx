import React, { useRef, useState } from 'react';
import {
  MessageSquare,
  X,
  Send,
  RotateCcw,
  Plus,
  Check,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CartItem, CatalogItem, ConfirmedOrder, PartyBrief } from '../types/party';
import {
  AssistantActionType,
  AssistantChatMessage,
  AssistantListMutation,
  createInitialAssistantMessages,
  generateCymbalAssistantReply,
} from '../engine/cymbalAssistant';
import { useVoiceControl } from '../hooks/useVoiceControl';

interface CymbalAssistantWidgetProps {
  catalog: CatalogItem[];
  cart: CartItem[];
  brief: PartyBrief;
  confirmedOrder: ConfirmedOrder | null;
  onAddProduct: (product: CatalogItem, qty: number) => void;
  onInspectProduct: (product: CatalogItem) => void;
  onMutateList: (mutation: AssistantListMutation) => void;
  onAction: (action: AssistantActionType) => void;
}

const ASSISTANT_QUICK_TOPICS = [
  'Add 2 terrazzo coasters',
  'Update budget to $500',
  'Check my bag & budget',
  'Delivery & curbside pickup',
  'Find shatterproof glassware',
];

export const CymbalAssistantWidget: React.FC<CymbalAssistantWidgetProps> = ({
  catalog,
  cart,
  brief,
  confirmedOrder,
  onAddProduct,
  onInspectProduct,
  onMutateList,
  onAction,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantChatMessage[]>(createInitialAssistantMessages);
  const endRef = useRef<HTMLDivElement | null>(null);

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

  const sendMessage = (rawText: string, speakResponse = false) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const userMessage: AssistantChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const result = generateCymbalAssistantReply(trimmed, {
      catalog,
      cart,
      brief,
      confirmedOrder,
    });

    if (result.mutation) {
      onMutateList(result.mutation);
    }

    setMessages((prev) => [...prev, userMessage, result.message]);
    setInput('');

    if (speakResponse || voiceRepliesEnabled) {
      speak(result.message.text);
    }

    setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input, false);
  };

  const handleMicToggle = () => {
    if (isListening) {
      stopListening();
      return;
    }
    startListening((transcript) => {
      sendMessage(transcript, true);
    });
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end">
      {isOpen && (
        <section
          aria-label="CymbalMart Assistant"
          className="mb-3 flex h-[540px] max-h-[calc(100vh-6rem)] w-[370px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white shadow-2xl sm:w-[420px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#E5E2DC] bg-[#18181B] px-5 py-3.5 text-white">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-white truncate">
                CymbalMart Assistant
              </h2>
              <p className="text-[11px] text-white/75 truncate">
                Voice &amp; Text Store Guide · Built-In Rules
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {synthesisSupported && (
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) stopSpeaking();
                    setVoiceRepliesEnabled(!voiceRepliesEnabled);
                  }}
                  className={`flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    voiceRepliesEnabled
                      ? 'bg-[#7C1D3A] text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                  aria-label={voiceRepliesEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                  title={voiceRepliesEnabled ? 'Voice replies on' : 'Voice replies off'}
                >
                  {voiceRepliesEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{voiceRepliesEnabled ? 'Voice On' : 'Voice Off'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  stopListening();
                  setMessages(createInitialAssistantMessages());
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white transition-colors"
                aria-label="Reset conversation"
                title="Reset conversation"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  stopListening();
                  setIsOpen(false);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white transition-colors"
                aria-label="Close CymbalMart Assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Topics */}
          <div className="flex gap-1.5 overflow-x-auto border-b border-[#ECE9E2] bg-[#FAF9F7] px-4 py-2.5">
            {ASSISTANT_QUICK_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => sendMessage(topic, false)}
                className="rounded-md border border-[#E5E2DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3F3F46] hover:border-[#7C1D3A]/40 hover:text-[#7C1D3A] transition-colors whitespace-nowrap shrink-0"
              >
                {topic}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex items-center gap-2 text-[10px] text-[#71717A]">
                  <span className="font-medium text-[#52525B]">
                    {msg.role === 'user' ? 'You' : 'CymbalMart Assistant'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                  {msg.role === 'assistant' && synthesisSupported && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => (isSpeaking ? stopSpeaking() : speak(msg.text))}
                        className="inline-flex items-center gap-1 text-[#52525B] hover:text-[#7C1D3A] transition-colors"
                        aria-label={isSpeaking ? 'Stop speaking reply' : 'Speak reply aloud'}
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
                      </button>
                    </>
                  )}
                </div>

                <div
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#7C1D3A] text-white'
                      : 'border border-[#E5E2DC] bg-[#FAF9F7] text-[#18181B]'
                  }`}
                >
                  <p>{msg.text}</p>

                  {msg.products && msg.products.length > 0 && (
                    <div className="mt-3 divide-y divide-[#ECE9E2] overflow-hidden rounded-lg border border-[#E5E2DC] bg-white">
                      {msg.products.map(({ product, recommendedQty }) => {
                        const inBag = cart.some((c) => c.product.id === product.id);
                        return (
                          <div key={product.id} className="p-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => onInspectProduct(product)}
                                className="block max-w-full truncate text-left font-semibold text-[#18181B] hover:text-[#7C1D3A] hover:underline"
                              >
                                {product.name}
                              </button>
                              <p className="text-[10px] text-[#71717A] tabular-nums">
                                {product.aisle} · ${product.price.toFixed(2)} ({product.unitLabel})
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onAddProduct(product, recommendedQty)}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                inBag
                                  ? 'bg-[#EFF5F1] text-[#2E5A3E]'
                                  : 'bg-[#18181B] text-white hover:bg-[#27272A]'
                              }`}
                            >
                              {inBag ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>In Bag</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3 w-3" />
                                  <span>Add {recommendedQty}×</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {msg.action && (
                    <button
                      type="button"
                      onClick={() => {
                        onAction(msg.action!.type);
                        if (msg.action!.type !== 'trim-budget') {
                          setIsOpen(false);
                        }
                      }}
                      className="mt-2.5 inline-flex items-center rounded-md bg-[#18181B] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#27272A] transition-colors"
                    >
                      {msg.action.label}
                    </button>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {/* Voice Status / Fallback Notice + Input Bar */}
          <div className="border-t border-[#ECE9E2] bg-white p-3 space-y-2">
            {(isListening || interimTranscript || voiceNotice || !recognitionSupported) && (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                {isListening ? (
                  <p className="font-medium text-[#7C1D3A] truncate">
                    Listening: {interimTranscript || 'Speak your request now...'}
                  </p>
                ) : voiceNotice ? (
                  <p className="text-[#B45309] truncate">{voiceNotice}</p>
                ) : (
                  <p className="text-[#71717A]">
                    Voice input unavailable in this browser — manual text input active.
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
                onClick={handleMicToggle}
                disabled={!recognitionSupported}
                title={
                  !recognitionSupported
                    ? 'Speech recognition unsupported — use text box'
                    : isListening
                      ? 'Stop listening'
                      : 'Speak to CymbalMart Assistant'
                }
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors shrink-0 ${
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
                    ? 'Listening... or type here'
                    : 'Speak or type a message...'
                }
                aria-label="Ask CymbalMart Assistant"
                className="flex-1 rounded-lg border border-[#D4D0C8] bg-[#FAF9F7] px-3 py-2 text-xs text-[#18181B] placeholder:text-[#71717A] focus:border-[#7C1D3A] focus:bg-white focus:outline-none"
              />

              <button
                type="submit"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#18181B] text-white hover:bg-[#27272A] transition-colors shrink-0"
                aria-label="Send message to CymbalMart Assistant"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Compact Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#27272A] bg-[#18181B] px-4 text-xs font-medium text-white shadow-lg hover:bg-[#27272A] transition-colors whitespace-nowrap"
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close CymbalMart Assistant' : 'Open CymbalMart Assistant'}
      >
        {isOpen ? <X className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
        <span>CymbalMart Assistant</span>
      </button>
    </div>
  );
};
