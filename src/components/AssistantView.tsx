import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, RotateCcw, AlertCircle } from 'lucide-react';
import type { ChatMessage, SavedMap, TravelDocument, Trip, VehicleService } from '../types';
import { getExpiryStatus } from '../lib/dateUtils';
import { MarkdownText } from './MarkdownText';
import { apiUrl } from '../lib/api';
import { AssistantPulseRings } from './CockpitGraphics';

interface AssistantViewProps {
  trips: Trip[];
  documents: TravelDocument[];
  services: VehicleService[];
  savedMaps: SavedMap[];
  queuedPrompt: string | null;
  onConsumeQueuedPrompt: () => void;
}

const CHAT_STORAGE_KEY = 'autocompanion_assistant_messages_v1';

const STARTER_PROMPTS = [
  'Which of my documents or vehicle services need renewal soon?',
  'Give me a pre-departure inspection checklist for a 500 km road trip.',
  'What documents (RC, Insurance, PUC, DL) must I carry for highway travel?',
  'Summarize my saved trips and downloaded offline maps.',
];

const WAVE_BARS = [
  { x: 18, h: 12, fill: '#00E29F', d: '0s' },
  { x: 34, h: 20, fill: '#6CD3F7', d: '0.15s' },
  { x: 50, h: 30, fill: '#00FEB4', d: '0.3s' },
  { x: 66, h: 16, fill: '#6CD3F7', d: '0.45s' },
  { x: 82, h: 24, fill: '#00E29F', d: '0.6s' },
  { x: 98, h: 14, fill: '#FF8890', d: '0.2s' },
  { x: 114, h: 32, fill: '#00FEB4', d: '0.5s' },
  { x: 130, h: 22, fill: '#6CD3F7', d: '0.35s' },
  { x: 146, h: 14, fill: '#00E29F', d: '0.1s' },
  { x: 162, h: 26, fill: '#FF8890', d: '0.4s' },
  { x: 178, h: 18, fill: '#6CD3F7', d: '0.25s' },
  { x: 194, h: 24, fill: '#00FEB4', d: '0.55s' },
  { x: 210, h: 12, fill: '#00E29F', d: '0.3s' },
];

function loadSavedMessages(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-40);
  } catch {
    return [];
  }
}

export function AssistantView({
  trips,
  documents,
  services,
  savedMaps,
  queuedPrompt,
  onConsumeQueuedPrompt,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedMessages());
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (!loading) {
      setElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 100) / 10);
    }, 200);
    return () => window.clearInterval(timer);
  }, [loading]);

  const buildContextSummary = () => {
    const tripLines = trips
      .slice(0, 8)
      .map(
        (t) =>
          `- Trip: ${t.title} (${t.origin} -> ${t.destination}, ${t.days}d, ${t.vehicleMode}, starts ${t.startDate || 'TBD'}, status: ${t.status})`
      );
    const docLines = documents.slice(0, 12).map((d) => {
      const exp = getExpiryStatus(d.expiryDate);
      return `- Doc: ${d.title} (${d.category}, number: ${d.docNumber || 'n/a'}, expiry: ${d.expiryDate || 'none'} — ${exp.label})`;
    });
    const serviceLines = services.slice(0, 12).map((s) => {
      const exp = getExpiryStatus(s.expiryDate);
      return `- Service: ${s.vehicleName} / ${s.serviceName} (last: ${s.serviceDate || 'n/a'}, due: ${s.expiryDate || 'none'} — ${exp.label})`;
    });
    const mapLines = savedMaps
      .slice(0, 8)
      .map((m) => `- Offline Map: ${m.title} (${m.origin} -> ${m.destination}, ${m.distanceText})`);

    return [...tripLines, ...docLines, ...serviceLines, ...mapLines].join('\n');
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const assistantMsgId = `a_${Date.now() + 1}`;
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const response = await fetch(apiUrl('/api/assistant/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stream: true,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          contextSummary: buildContextSummary(),
        }),
      });

      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let streamedText = '';
        let receivedDone = false;

        setMessages((prev) => [
          ...prev,
          { id: assistantMsgId, role: 'assistant', content: '' },
        ]);

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith('data:')) continue;
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;
            const evt = JSON.parse(rawJson) as {
              type?: string;
              text?: string;
              reply?: string;
              error?: string;
            };
            if (evt.type === 'delta' && evt.text) {
              streamedText += evt.text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: streamedText } : m
                )
              );
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Assistant could not respond.');
            } else if (evt.type === 'done') {
              receivedDone = true;
              const finalText = String(evt.reply || streamedText).trim();
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: finalText } : m
                )
              );
            }
          }
        }

        if (!receivedDone && !streamedText.trim()) {
          setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
          throw new Error('The connection closed before a reply arrived. Please try again.');
        }
      } else {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Assistant could not respond.');
        }

        setMessages((prev) => [
          ...prev,
          {
            id: assistantMsgId,
            role: 'assistant',
            content: String(data.reply || ''),
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => !(m.id === assistantMsgId && !m.content.trim()))
      );
      setError(err instanceof Error ? err.message : 'Failed to reach assistant.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (queuedPrompt) {
      void sendMessage(queuedPrompt);
      onConsumeQueuedPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  return (
    <div className="bg-grad-obsidian border border-[#185142] rounded-2xl flex flex-col h-[calc(100vh-11rem)] lg:h-[calc(100vh-8.5rem)] min-h-[480px] card-3d overflow-hidden">
      <div className="px-6 py-4 border-b border-[#185142] bg-[#001711] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <AssistantPulseRings className="w-11 h-11 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[#E6FFF4]">
              Trip & Compliance AI Assistant
            </h2>
            <p className="text-xs text-[#7FB6A4] truncate">
              Connected to {trips.length} trips · {documents.length} docs · {services.length} services ·{' '}
              {savedMaps.length} offline maps
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
              sessionStorage.removeItem(CHAT_STORAGE_KEY);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#C1FAE6] bg-[#00251C] border border-[#185142] rounded-full hover:border-[#00E29F] hover:text-[#E6FFF4] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New chat</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {messages.length === 0 ? (
          <div className="max-w-xl mx-auto py-8 space-y-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <AssistantPulseRings className="w-24 h-24 animate-float-gentle" />
              <svg viewBox="0 0 232 48" className="w-56 h-12 mx-auto" aria-hidden="true">
                {WAVE_BARS.map((bar) => (
                  <rect
                    key={bar.x}
                    x={bar.x}
                    y={24 - bar.h / 2}
                    width="5"
                    height={bar.h}
                    rx="2.5"
                    fill={bar.fill}
                    className="wave-bar"
                    style={{ animationDelay: bar.d }}
                  />
                ))}
              </svg>
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-xl font-semibold text-[#E6FFF4]">
                Ask anything about your rides, routes, or paperwork
              </h3>
              <p className="text-sm text-[#7FB6A4]">
                The assistant reads your trips, RC/Insurance/PUC/DL documents, service logs, and offline maps to give tailored answers.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="p-3.5 text-xs font-medium text-[#C1FAE6] bg-[#00251C] border border-[#185142] rounded-xl hover:border-[#00FEB4] hover:text-[#E6FFF4] transition-colors leading-relaxed"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'assistant' && !msg.content.trim()) return null;
            return (
              <div
                key={msg.id}
                className={`animate-view-enter flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-grad-cyan border border-[#6CD3F7]/30 text-[#E2F6FF] text-sm leading-relaxed'
                      : 'bg-[#00251C] border border-[#185142] text-[#C1FAE6]'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <MarkdownText content={msg.content} />
                  )}
                </div>
              </div>
            );
          })
        )}

        {loading &&
          !messages.some(
            (m) => m.role === 'assistant' && m.content.trim().length > 0 && m.id === messages[messages.length - 1]?.id
          ) && (
            <div className="flex justify-start">
              <div className="bg-[#00251C] border border-[#185142] rounded-full px-4 py-2 inline-flex items-center gap-2.5 text-xs text-[#C1FAE6]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00FEB4]" />
                <span>Thinking...</span>
                <span className="font-mono tabular-nums text-[#00FEB4]">
                  {elapsedSec.toFixed(1)}s
                </span>
              </div>
            </div>
          )}

        {error && (
          <div className="flex items-start gap-2 text-xs text-[#FFEFEF] bg-grad-rose border border-[#FF8890]/40 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-4 border-t border-[#185142] bg-[#001711] flex items-center gap-2.5 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about services, renewals, charging stops, or routes..."
          className="flex-1 px-4 py-2.5 text-sm cockpit-input rounded-full"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-mint-btn rounded-full disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
