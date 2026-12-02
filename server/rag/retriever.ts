import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export interface RagChunk {
  id: string
  docFile: string
  docTitle: string
  section: string
  content: string
}

export interface RetrievedChunk extends RagChunk {
  score: number
}

interface IndexedChunk {
  chunk: RagChunk
  wordFreq: Map<string, number>
  ngramFreq: Map<string, number>
  headingTerms: Set<string>
  wordLen: number
  ngramLen: number
}

interface RagIndex {
  chunks: IndexedChunk[]
  wordDf: Map<string, number>
  ngramDf: Map<string, number>
  avgWordLen: number
  avgNgramLen: number
  docCount: number
}

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DOCS_DIR = path.join(__dirname, 'docs')

const STOP_WORDS = new Set([
  'і', 'й', 'та', 'або', 'чи', 'але', 'що', 'як', 'для', 'при', 'від', 'до', 'на', 'у', 'в', 'з', 'із', 'зі',
  'по', 'за', 'про', 'під', 'над', 'не', 'ні', 'так', 'це', 'цей', 'ця', 'ці', 'той', 'такий', 'який', 'яка',
  'яке', 'які', 'є', 'буде', 'бути', 'можна', 'треба', 'потрібно', 'мені', 'мене', 'ви', 'ми', 'вони', 'його',
  'її', 'їх', 'тут', 'там', 'ще', 'вже', 'дуже', 'лише', 'тільки', 'якщо', 'коли', 'де', 'хто', 'скільки',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'can', 'how', 'what',
])

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^\p{L}\p{N}\s.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function stemToken(token: string): string {
  // Light morphological normalization for Ukrainian/Slavic inflections
  if (/^[а-яіїєґ]+$/u.test(token) && token.length >= 5) {
    return token.replace(
      /(ами|ями|ові|еві|єві|ого|его|ому|ему|ими|іми|ння|ття|ість|ості|ати|яти|ити|іти|ють|ать|ять|ться|еться|иться|ою|ею|єю|ів|їв|ій|их|іх|им|ім|ам|ям|ах|ях|ом|ем|єм|а|я|у|ю|и|і|е|є|о)$/u,
      '',
    ) || token.slice(0, 4)
  }
  return token
}

function tokenizeWords(input: string): string[] {
  const normalized = normalizeText(input)
  if (!normalized) return []
  const rawTokens = normalized.split(' ').filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
  const result: string[] = []
  for (const t of rawTokens) {
    result.push(t)
    const stemmed = stemToken(t)
    if (stemmed && stemmed.length >= 3 && stemmed !== t) {
      result.push(stemmed)
    }
  }
  return result
}

function extractNgrams(input: string): string[] {
  const normalized = normalizeText(input)
  if (!normalized) return []
  const words = normalized.split(' ').filter((w) => w.length >= 4 && !STOP_WORDS.has(w))
  const ngrams: string[] = []
  for (const w of words) {
    for (let i = 0; i <= w.length - 4; i++) {
      ngrams.push(w.slice(i, i + 4))
    }
  }
  return ngrams
}

function countFreq(tokens: string[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const token of tokens) {
    map.set(token, (map.get(token) ?? 0) + 1)
  }
  return map
}

function chunkMarkdown(docFile: string, markdown: string): RagChunk[] {
  const lines = markdown.split(/\r?\n/)
  let docTitle = docFile.replace(/\.md$/i, '')
  let currentSection = 'Загальна інформація'
  let buffer: string[] = []
  const rawSections: { section: string; text: string }[] = []

  const flush = () => {
    const text = buffer.join('\n').trim()
    if (text) {
      rawSections.push({ section: currentSection, text })
    }
    buffer = []
  }

  for (const line of lines) {
    const h1 = line.match(/^#\s+(.+)$/)
    if (h1) {
      docTitle = h1[1].trim()
      continue
    }
    const h2 = line.match(/^##\s+(.+)$/)
    if (h2) {
      flush()
      currentSection = h2[1].trim()
      continue
    }
    buffer.push(line)
  }
  flush()

  const chunks: RagChunk[] = []
  let idx = 0

  for (const item of rawSections) {
    if (item.text.length <= 1200) {
      chunks.push({
        id: `${docFile}#${++idx}`,
        docFile,
        docTitle,
        section: item.section,
        content: item.text,
      })
      continue
    }

    // Split long sections by paragraphs while keeping context compact
    const paragraphs = item.text.split(/\n{2,}/)
    let acc = ''
    for (const p of paragraphs) {
      if (acc && acc.length + p.length + 2 > 1000) {
        chunks.push({
          id: `${docFile}#${++idx}`,
          docFile,
          docTitle,
          section: item.section,
          content: acc.trim(),
        })
        acc = p
      } else {
        acc = acc ? `${acc}\n\n${p}` : p
      }
    }
    if (acc.trim()) {
      chunks.push({
        id: `${docFile}#${++idx}`,
        docFile,
        docTitle,
        section: item.section,
        content: acc.trim(),
      })
    }
  }

  return chunks
}

function buildIndex(): RagIndex {
  const allChunks: RagChunk[] = []
  if (fs.existsSync(DOCS_DIR)) {
    const files = fs
      .readdirSync(DOCS_DIR)
      .filter((f) => f.endsWith('.md'))
      .sort()
    for (const file of files) {
      const content = fs.readFileSync(path.join(DOCS_DIR, file), 'utf-8')
      allChunks.push(...chunkMarkdown(file, content))
    }
  }

  const indexed: IndexedChunk[] = []
  const wordDf = new Map<string, number>()
  const ngramDf = new Map<string, number>()
  let totalWordLen = 0
  let totalNgramLen = 0

  for (const chunk of allChunks) {
    const fullText = `${chunk.docTitle} ${chunk.section}\n${chunk.content}`
    const words = tokenizeWords(fullText)
    const ngrams = extractNgrams(fullText)
    const wordFreq = countFreq(words)
    const ngramFreq = countFreq(ngrams)
    const headingTerms = new Set(tokenizeWords(`${chunk.docTitle} ${chunk.section}`))

    for (const term of wordFreq.keys()) {
      wordDf.set(term, (wordDf.get(term) ?? 0) + 1)
    }
    for (const ng of ngramFreq.keys()) {
      ngramDf.set(ng, (ngramDf.get(ng) ?? 0) + 1)
    }

    totalWordLen += words.length
    totalNgramLen += ngrams.length

    indexed.push({
      chunk,
      wordFreq,
      ngramFreq,
      headingTerms,
      wordLen: words.length || 1,
      ngramLen: ngrams.length || 1,
    })
  }

  const count = indexed.length || 1
  return {
    chunks: indexed,
    wordDf,
    ngramDf,
    avgWordLen: totalWordLen / count || 1,
    avgNgramLen: totalNgramLen / count || 1,
    docCount: new Set(allChunks.map((c) => c.docFile)).size,
  }
}

let cachedIndex: RagIndex | null = null

export function getRagIndex(): RagIndex {
  if (!cachedIndex) {
    cachedIndex = buildIndex()
  }
  return cachedIndex
}

export function getRagStats(): { documents: number; chunks: number } {
  const index = getRagIndex()
  return {
    documents: index.docCount,
    chunks: index.chunks.length,
  }
}

function bm25Score(
  queryTerms: string[],
  termFreq: Map<string, number>,
  dfMap: Map<string, number>,
  docLen: number,
  avgDocLen: number,
  totalDocs: number,
): number {
  const k1 = 1.5
  const b = 0.75
  let score = 0

  for (const term of new Set(queryTerms)) {
    const tf = termFreq.get(term) ?? 0
    if (tf === 0) continue
    const df = dfMap.get(term) ?? 0
    const idf = Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5))
    const denom = tf + k1 * (1 - b + b * (docLen / avgDocLen))
    score += idf * ((tf * (k1 + 1)) / denom)
  }

  return score
}

export function retrieveRagChunks(query: string, topK = 4): RetrievedChunk[] {
  const index = getRagIndex()
  if (index.chunks.length === 0) return []

  const queryWords = tokenizeWords(query)
  const queryNgrams = extractNgrams(query)
  if (queryWords.length === 0 && queryNgrams.length === 0) return []

  const totalChunks = index.chunks.length
  const scored: RetrievedChunk[] = []

  for (const item of index.chunks) {
    const wordScore = bm25Score(
      queryWords,
      item.wordFreq,
      index.wordDf,
      item.wordLen,
      index.avgWordLen,
      totalChunks,
    )
    const ngramScore = bm25Score(
      queryNgrams,
      item.ngramFreq,
      index.ngramDf,
      item.ngramLen,
      index.avgNgramLen,
      totalChunks,
    )

    let headingBonus = 0
    for (const term of new Set(queryWords)) {
      if (item.headingTerms.has(term)) headingBonus += 1.2
    }

    const totalScore = wordScore * 1.4 + ngramScore * 0.45 + headingBonus
    if (totalScore > 0.3) {
      scored.push({
        ...item.chunk,
        score: Number(totalScore.toFixed(3)),
      })
    }
  }

  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, topK)
}
