import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Sparkles, X } from 'lucide-react'
import { api } from '../api/client'
import type { BugReport, TabId } from '../types'

interface AutomationAssistantProps {
  onNavigate: (tab: TabId) => void
  onBugCreated: (bug: BugReport) => void
}

interface ChatMessage {
  id: string
  sender: 'bot' | 'user'
  text: string
  actionTab?: TabId
  actionLabel?: string
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="rounded bg-black/15 px-1 py-0.5 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    return <span key={i}>{part}</span>
  })
}

export function AutomationAssistant({
  onNavigate,
  onBugCreated,
}: AutomationAssistantProps) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [awaitingBugText, setAwaitingBugText] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      sender: 'bot',
      text: 'Привіт! Допоможу обрати пластик, розібратися з проблемами друку, підкажу по замовленню або прийму повідомлення про помилку в ПЗ.',
    },
  ])
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, sending, open])

  const handleUserText = async (raw: string) => {
    const text = raw.trim()
    if (!text || sending) return

    const history = messages
      .filter((m) => m.id !== 'init')
      .slice(-8)
      .map((m) => ({
        role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.text,
      }))

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text }])
    setSending(true)

    try {
      const res = await api.sendBotMessage(text, awaitingBugText, history)
      setAwaitingBugText(res.awaitingBugText)
      if (res.createdBug) {
        onBugCreated(res.createdBug)
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: res.reply,
          actionTab: res.actionTab,
          actionLabel: res.actionLabel,
        },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: 'Не вдалося з’єднатися з сервером. Перевірте, що бекенд запущено.',
        },
      ])
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim()) return
    const text = input
    setInput('')
    void handleUserText(text)
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="lc-card animate-pop-in flex h-[470px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl shadow-2xl">
          <div className="lc-carbon-grid flex items-center justify-between border-b border-white/10 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ff4f17] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <span className="font-display block text-[11px] font-semibold tracking-tight text-white">
                  LAYERCORE AI
                </span>
                <span className="flex items-center gap-1 font-mono text-[9px] text-zinc-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Інженерна підтримка
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Закрити"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 space-y-2.5 overflow-y-auto bg-[var(--lc-bg)] p-3.5 text-xs"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`animate-view-enter flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.sender === 'user'
                      ? 'rounded-br-sm bg-[var(--lc-accent)] text-white'
                      : 'rounded-bl-sm border border-[var(--lc-border)] bg-[var(--lc-surface)] text-[var(--lc-text)]'
                  }`}
                >
                  {renderFormattedText(m.text)}
                </div>
                {m.actionTab && m.actionLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(m.actionTab!)
                      setOpen(false)
                    }}
                    className="mt-1.5 rounded-lg bg-[var(--lc-accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--lc-accent)] transition hover:bg-[var(--lc-accent)] hover:text-white cursor-pointer"
                  >
                    {m.actionLabel}
                  </button>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex items-start animate-view-enter">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-[var(--lc-border)] bg-[var(--lc-surface)] px-3.5 py-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--lc-accent)] typing-dot-1" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--lc-accent)] typing-dot-2" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--lc-accent)] typing-dot-3" />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-[var(--lc-border)] bg-[var(--lc-surface)] px-3 py-2">
            {['Вибір пластику', 'Проблема друку', 'Замовлення', 'Помилка в ПЗ'].map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => void handleUserText(label)}
                className="lc-btn-ghost rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex gap-2 border-t border-[var(--lc-border)] bg-[var(--lc-surface)] p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={awaitingBugText ? 'Опишіть помилку в ПЗ...' : 'Напишіть запит...'}
              className="lc-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={sending}
              className="lc-btn-primary rounded-xl px-3 py-2 disabled:opacity-60 cursor-pointer"
              aria-label="Надіслати"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative inline-flex items-center gap-2.5 rounded-2xl border border-[#ff4f17]/40 bg-[#121316] px-4 py-3 text-xs font-semibold text-white shadow-[0_14px_32px_-10px_rgba(0,0,0,0.6)] transition hover:-translate-y-0.5 hover:bg-[#ff4f17] active:scale-[0.97] cursor-pointer"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-[#ff4f17] group-hover:bg-white animate-pulse-ring" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#ff4f17] group-hover:bg-white" />
          </span>
          <Sparkles className="h-4 w-4 text-[#ff4f17] group-hover:text-white transition-colors" />
          <span>ШІ-помічник</span>
        </button>
      )}
    </div>
  )
}
