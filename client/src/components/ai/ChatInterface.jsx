import { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, Trash2, Bot, User } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const SUGGESTED_QUESTIONS = [
  'Why is my video not uploading?',
  'How can I create a subfolder?',
  "Where can I find my previous month's projects?",
  "Why can't I access another user's folder?",
  'How do I rename an uploaded file?',
  'Why am I getting a permission denied error?',
];

function FormattedText({ text = '' }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        // Simple bold + inline code formatting
        const parts = line.split(/(\*\*.*?\*\*|`[^`]+`)/g);
        return (
          <p key={i}>
            {parts.map((part, j) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={j} className="font-bold">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              if (part.startsWith('`') && part.endsWith('`')) {
                return (
                  <code key={j} className="px-1.5 py-0.5 rounded bg-black/15 text-[#FF8C32] text-[12px] font-mono">
                    {part.slice(1, -1)}
                  </code>
                );
              }
              return <span key={j}>{part}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export default function ChatInterface({ compact = false }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [aiMode, setAiMode] = useState('grounded-kb');
  const endRef = useRef(null);
  const toast = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get('/ai/conversation');
        setMessages(data.conversation?.messages || []);
        setAiMode(data.aiMode || 'grounded-kb');
      } catch (err) {
        toast.error(getApiError(err, 'Could not load AI chat history.'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textOverride) => {
    const msg = (textOverride ?? input).trim();
    if (!msg || sending) return;
    setInput('');

    const optimisticUser = { _id: `tmp-${Date.now()}`, role: 'user', content: msg };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      const { data } = await api.post('/ai/chat', { message: msg });
      setMessages((prev) => [...prev, data.reply]);
      setAiMode(data.aiMode || aiMode);
    } catch (err) {
      toast.error(getApiError(err));
      setMessages((prev) => [
        ...prev,
        {
          _id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'Sorry, I encountered a connection issue. Please try again in a moment.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    try {
      const { data } = await api.delete('/ai/conversation');
      setMessages(data.conversation?.messages || []);
      toast.success('Conversation cleared.');
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div
      className={`flex flex-col bg-[#101010] text-white overflow-hidden border border-white/10 ${
        compact ? 'h-[520px] rounded-2xl shadow-2xl' : 'h-[calc(100vh-190px)] min-h-[540px] rounded-2xl shadow-glass'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between bg-[#161616] shrink-0">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shadow-orange"
            style={{ background: 'linear-gradient(135deg, #FF8C32 0%, #FF6B00 60%, #E85D04 100%)' }}
          >
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white leading-tight">GrowthPilot AI</h4>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#FF8C32]">
              {aiMode === 'openai' ? 'Live AI • Platform Support' : 'Platform Support Assistant'}
            </p>
          </div>
        </div>
        <button
          onClick={clearHistory}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          title="Clear conversation"
        >
          <Trash2 className="w-3.5 h-3.5" />
          {!compact && 'Clear Chat'}
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {loading ? (
          <div className="py-10 text-center text-xs text-white/45">Loading GrowthPilot AI...</div>
        ) : (
          messages.map((m, idx) => {
            const isUser = m.role === 'user';
            return (
              <div key={m._id || idx} className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}>
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isUser ? 'bg-[#FF6B00] text-white' : 'bg-white/10 text-[#FF8C32]'
                  }`}
                >
                  {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-4 h-4" />}
                </div>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm ${
                    isUser
                      ? 'bg-[#FF6B00] text-white rounded-tr-sm'
                      : 'bg-[#1C1C1C] text-white/90 border border-white/[0.07] rounded-tl-sm'
                  }`}
                >
                  <FormattedText text={m.content} />
                </div>
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white/10 text-[#FF8C32] flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="rounded-2xl rounded-tl-sm bg-[#1C1C1C] border border-white/[0.07] px-4 py-3 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FF6B00] animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 rounded-full bg-[#FF8C32] animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 rounded-full bg-[#E85D04] animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Suggested Questions */}
      <div className="px-4 py-2 border-t border-white/[0.06] bg-[#141414] flex gap-1.5 overflow-x-auto shrink-0">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => sendMessage(q)}
            disabled={sending}
            className="whitespace-nowrap px-2.5 py-1.5 rounded-full text-[11px] font-medium bg-white/[0.06] text-white/75 border border-white/10 hover:border-[#FF6B00]/60 hover:text-white transition-colors shrink-0"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3 bg-[#161616] border-t border-white/10 flex items-center gap-2 shrink-0"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about uploads, folders, permissions, or errors..."
          className="gp-input-dark flex-1"
          disabled={sending}
        />
        <button type="submit" disabled={sending || !input.trim()} className="btn-orange px-3.5 py-2.5 shrink-0">
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
