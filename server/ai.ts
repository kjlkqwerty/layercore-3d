import type { AuthUser, TabId } from '../src/types/index.ts'
import { loadEnv } from './env.ts'
import { retrieveRagChunks } from './rag/retriever.ts'
import { listOrdersByUser, readDb } from './store.ts'

loadEnv()

export interface ChatHistoryItem {
  role: 'user' | 'assistant'
  content: string
}

export interface AiChatResult {
  reply: string
  actionTab?: TabId
  actionLabel?: string
  awaitingBugText: boolean
}

const DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1'
const DEFAULT_MODEL = 'openai/gpt-oss-120b'

const ACTION_LABELS: Record<TabId, string> = {
  home: 'На головну',
  materials: 'Відкрити вибір пластику',
  troubleshooting: 'Відкрити вирішення проблем',
  orders: 'Перейти до замовлень',
  bugs: 'Переглянути помилки в ПЗ',
  admin: 'Відкрити адмін-панель',
}

export function getAiConfig() {
  loadEnv()
  const apiKey = (process.env.GROQ_API_KEY || process.env.AI_API_KEY || '').trim()
  const baseUrl = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).trim().replace(/\/+$/, '')
  const model = (process.env.AI_MODEL || DEFAULT_MODEL).trim()
  const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(baseUrl)
  return {
    apiKey,
    baseUrl,
    model,
    configured: Boolean(apiKey) || isLocal,
  }
}

function isBugReportIntent(text: string): boolean {
  const q = text.toLowerCase()
  return (
    q === 'помилка в пз' ||
    /\b(баг|помилк|збій|не працює сайт|не працює форма|не працює кнопка|глюк)\w*/u.test(q)
  )
}

function inferActionTab(userText: string, replyText: string): TabId | undefined {
  const combined = `${userText} ${replyText}`.toLowerCase()
  if (/кав|рецепт|еспресо|лате|не надаються|лише з 3d-друком/u.test(combined)) {
    return undefined
  }
  if (/замов|вартіст|ціна друку|stl|step|3mf|тираж|доставк/u.test(userText.toLowerCase())) {
    return 'orders'
  }
  if (/пластик|матеріал|філамент|\bpla\b|\bpetg\b|\babs\b|\basa\b|\btpu\b|сушк/u.test(userText.toLowerCase())) {
    return 'materials'
  }
  if (
    /проблем|відкле|варпінг|warping|нитк|павутин|stringing|недоекструз|зміщен|зсув|шар|сопло|слоняч|banding/u.test(
      userText.toLowerCase(),
    )
  ) {
    return 'troubleshooting'
  }
  return undefined
}

function buildLiveCatalogSummary(user: AuthUser): string {
  const db = readDb()
  const materialsLine = db.materials
    .map((m) => `${m.name}: ${m.pricePerGramUah} ₴/г (сопло ${m.nozzleTemp}, стіл ${m.bedTemp}, до ${m.heatLimitC} °C)`)
    .join('; ')

  const matNameById = new Map(db.materials.map((m) => [m.id, m.name]))
  const formatOrderLine = (o: (typeof db.orders)[number]) =>
    `${o.id}: «${o.partName}» — статус «${o.status}», ${matNameById.get(o.materialId) ?? o.materialId}${o.color ? ` (${o.color})` : ''}, ${o.quantity} шт × ${o.estimatedGrams} г, сума ${o.totalPriceUah} ₴, дата ${o.createdAt}`

  if (user.role !== 'admin') {
    const myOrders = listOrdersByUser(user.id).slice(0, 15)
    const ordersBlock =
      myOrders.length > 0
        ? `Замовлення поточного користувача (${user.name}):\n${myOrders.map((o) => `- ${formatOrderLine(o)}`).join('\n')}`
        : `У поточного користувача (${user.name}) поки що немає оформлених замовлень.`

    return [`Актуальні матеріали у каталозі: ${materialsLine}.`, ordersBlock].join('\n\n')
  }

  const openOrders = db.orders.filter((o) => o.status !== 'Готово').length
  const openBugs = db.bugs.filter((b) => b.status !== 'Вирішено').length
  const recentOrders = db.orders.slice(0, 15)
  const ordersBlock =
    recentOrders.length > 0
      ? `Останні замовлення в системі:\n${recentOrders.map((o) => `- ${formatOrderLine(o)} (клієнт: ${o.customerName})`).join('\n')}`
      : 'Замовлень у системі поки немає.'

  return [
    `Актуальні матеріали у каталозі: ${materialsLine}.`,
    `Активних замовлень у черзі: ${openOrders}, відкритих помилок ПЗ: ${openBugs}.`,
    ordersBlock,
  ].join('\n\n')
}

function parseActionTag(rawReply: string): { text: string; actionTab?: TabId } {
  const match = rawReply.match(/\[\[TAB:(home|materials|troubleshooting|orders|bugs)\]\]\s*$/i)
  if (!match) {
    return { text: rawReply.trim() }
  }
  const tab = match[1].toLowerCase() as TabId
  const text = rawReply.replace(match[0], '').trim()
  return { text, actionTab: tab }
}

function buildFallbackReply(
  userMessage: string,
  ragChunks: ReturnType<typeof retrieveRagChunks>,
  configured: boolean,
): AiChatResult {
  const q = userMessage.toLowerCase()
  if (q.includes('кав') || q.includes('рецепт') || q.includes('еспресо') || q.includes('лате')) {
    return {
      reply:
        'Я допомагаю лише з питаннями 3D-друку (пластики, проблеми друку, замовлення, обладнання) та помилками в ПЗ LayerCore 3D.',
      awaitingBugText: false,
    }
  }

  const suffix = configured
    ? ''
    : '\n\n(Для повноцінних ШІ-відповідей додайте GROQ_API_KEY у файл .env на сервері.)'

  if (ragChunks.length > 0) {
    const top = ragChunks[0]
    const cleanSnippet = top.content
      .replace(/\*\*/g, '')
      .split('\n')
      .slice(0, 6)
      .join('\n')
      .trim()
    const tab = inferActionTab(userMessage, cleanSnippet)
    return {
      reply: `${cleanSnippet}${suffix}`,
      actionTab: tab,
      actionLabel: tab ? ACTION_LABELS[tab] : undefined,
      awaitingBugText: false,
    }
  }

  return {
    reply: configured
      ? 'Тимчасово не вдалося отримати відповідь від ШІ-моделі. Спробуйте повторити запит або скористайтеся розділами сайту.'
      : 'Зараз ШІ-модель не підключена (не задано GROQ_API_KEY у .env). Ви можете обрати пластик, переглянути вирішення проблем, оформити замовлення або повідомити про помилку в ПЗ.',
    awaitingBugText: false,
  }
}

export async function generateAiReply(
  userMessage: string,
  history: ChatHistoryItem[] = [],
  user: AuthUser,
): Promise<AiChatResult> {
  const role = user.role
  if (isBugReportIntent(userMessage)) {
    return {
      reply:
        'Напишіть одним повідомленням, яка саме помилка виникла в ПЗ (де і що пішло не так) — я одразу зареєструю її в баг-трекері.',
      awaitingBugText: true,
    }
  }

  // Enrich short follow-up queries with the previous user message for better RAG retrieval
  const prevUserMsg = [...history].reverse().find((m) => m.role === 'user')?.content ?? ''
  const ragQuery = userMessage.length < 30 && prevUserMsg ? `${prevUserMsg} ${userMessage}` : userMessage
  const ragChunks = retrieveRagChunks(ragQuery, 4)

  const config = getAiConfig()
  if (!config.configured) {
    return buildFallbackReply(userMessage, ragChunks, false)
  }

  const contextBlocks =
    ragChunks.length > 0
      ? ragChunks.map((c) => `### ${c.section}\n${c.content}`).join('\n\n')
      : 'Спеціальних збігів у базі знань не знайдено.'

  const systemPrompt = [
    'Ти — вбудований ШІ-помічник платформи LayerCore 3D (IT-фірма з 3D-друку).',
    'Відповідай українською мовою: чітко, практично, без зайвої води (зазвичай 2–6 речень або короткий список кроків).',
    'Спирайся на наведений нижче контекст бази знань та актуальні дані каталогу. Не вигадуй цін, матеріалів або умов, яких немає в контексті.',
    'ВАЖЛИВО: ніколи не згадуй назви документів, файлів, розділів бази знань чи слово "RAG" у відповіді — відповідай природно, як досвідчений інженер підтримки LayerCore 3D.',
    'Працюй лише з темами 3D-друку, матеріалів, діагностики дефектів, замовлень, обладнання та підтримки ПЗ порталу. На сторонні запити (кава, рецепти, політика тощо) ввічливо відмовляй.',
    'Якщо користувачу логічно перейти в один із розділів сайту, можеш додати в самому кінці відповіді з нового рядка ОДИН тег: [[TAB:materials]], [[TAB:troubleshooting]] або [[TAB:orders]]' +
      (role === 'admin' ? ', або [[TAB:bugs]].' : '.') +
      ' Якщо перехід не потрібен — не додавай тег.',
    '',
    '=== АКТУАЛЬНІ ДАНІ КАТАЛОГУ ТА ЗАМОВЛЕНЬ ===',
    buildLiveCatalogSummary(user),
    '',
    '=== КОНТЕКСТ БАЗИ ЗНАНЬ ===',
    contextBlocks,
  ].join('\n')

  const recentHistory = history
    .slice(-8)
    .filter((m) => m.content && (m.role === 'user' || m.role === 'assistant'))
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }))

  const messages = [
    { role: 'system', content: systemPrompt },
    ...recentHistory,
    { role: 'user', content: userMessage },
  ]

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 20000)

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`
  }

  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.3,
        max_tokens: 1024,
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const errBody = await response.text().catch(() => '')
      console.error(`AI API error (${response.status}):`, errBody.slice(0, 300))
      return buildFallbackReply(userMessage, ragChunks, true)
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const rawReply = data.choices?.[0]?.message?.content
      ?.replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim()
    if (!rawReply) {
      return buildFallbackReply(userMessage, ragChunks, true)
    }

    const parsed = parseActionTag(rawReply)
    let actionTab = parsed.actionTab ?? inferActionTab(userMessage, parsed.text)
    if (role !== 'admin' && (actionTab === 'bugs' || actionTab === 'admin')) {
      actionTab = undefined
    }

    return {
      reply: parsed.text,
      actionTab,
      actionLabel: actionTab ? ACTION_LABELS[actionTab] : undefined,
      awaitingBugText: false,
    }
  } catch (err) {
    console.error('AI request failed:', err instanceof Error ? err.message : err)
    return buildFallbackReply(userMessage, ragChunks, true)
  } finally {
    clearTimeout(timeout)
  }
}
