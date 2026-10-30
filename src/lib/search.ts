import { CARD_TYPE_META } from "@/lib/card-types";
import { keySearchText } from "@/lib/fact-keys";
import type { CardWithDetails } from "@/lib/cards";

export type CardMatch = {
  card: CardWithDetails;
  score: number;
  matchedField?: { key: string; value: string };
};

type Field = CardWithDetails["fields"][number];

export type FactMatch = {
  card: CardWithDetails;
  field: Field;
  score: number;
};

// Lowercase and strip diacritics so "Aadhár" finds "aadhar".
function norm(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Words that carry no meaning in a question ("what is my pan").
const STOP = new Set(["my", "me", "the", "a", "an", "of", "for", "is", "what", "whats", "what's", "show", "give", "tell", "please", "find", "get", "and", "to", "in", "on", "i", "need"]);
// Words that help when they match but never rule a result out ("ifsc code").
const SOFT = new Set(["code", "no", "number", "num", "details", "detail", "info", "id"]);

function tokenize(query: string) {
  return norm(query)
    .split(/[\s,?]+/)
    .map((t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((t) => t && !STOP.has(t));
}

// Optimal string alignment distance (Levenshtein + adjacent swaps), stopping early past `max`.
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

// Score one token against one string: exact > prefix > word-start > substring > typo.
function scoreText(text: string, token: string): number {
  if (!text) return 0;
  if (text === token) return 100;
  if (text.startsWith(token)) return 80;
  if (text.includes(` ${token}`)) return 60;
  if (text.includes(token)) return 40;
  // A typo ("karnantak" → "karnataka"): one edit for short words, two for long ones.
  if (token.length >= 4 && !/^\d+$/.test(token)) {
    const max = token.length >= 7 ? 2 : 1;
    const words = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      if (word.length < 3) continue;
      // Compare against the word, and against its start for a word still being typed.
      if (editDistance(word, token, max) <= max || (word.length > token.length && editDistance(word.slice(0, token.length), token, max) <= max)) {
        return i === 0 ? 35 : 30; // like prefix vs. word-start: the leading word ranks first
      }
    }
  }
  return 0;
}

type Prepared = {
  card: CardWithDetails;
  title: string;
  aliases: string[];
  tags: string[];
  typeLabel: string;
  notes: string;
  fields: { field: Field; key: string; keyText: string; value: string }[];
};

function prepare(card: CardWithDetails): Prepared {
  return {
    card,
    title: norm(card.title),
    aliases: card.aliases.map(norm),
    tags: card.tags.map(norm),
    typeLabel: norm(`${CARD_TYPE_META[card.type].label} ${CARD_TYPE_META[card.type].plural}`),
    notes: norm(card.notes),
    fields: card.fields.map((f) => ({
      field: f,
      key: norm(f.key),
      keyText: norm(keySearchText(f.key)),
      // Secret values are never searched — only their names.
      value: f.isSecret ? "" : norm(f.value),
    })),
  };
}

function subjectScore(p: Prepared, token: string) {
  let best = scoreText(p.title, token) * 1.5;
  for (const a of p.aliases) best = Math.max(best, scoreText(a, token) * 1.3);
  for (const t of p.tags) best = Math.max(best, scoreText(t, token));
  return Math.max(best, scoreText(p.typeLabel, token) * 0.8);
}

const fieldScore = (f: Prepared["fields"][number], token: string) =>
  Math.max(scoreText(f.key, token) * 1.2, scoreText(f.keyText, token), scoreText(f.value, token) * 0.9);

// Runs entirely in memory over the cards already loaded on the client, so
// results appear as you type with no server round trip. Every meaningful
// token must match somewhere on the card (AND); filler words are ignored and
// "soft" words ("code", "number") only add to the score.
export function searchCards(cards: CardWithDetails[], query: string, limit = 20): CardMatch[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];

  const results: CardMatch[] = [];
  for (const card of cards) {
    const p = prepare(card);
    let total = 0;
    let matchedField: CardMatch["matchedField"];
    let allMatched = true;

    for (const token of tokens) {
      let best = subjectScore(p, token);
      for (const f of p.fields) {
        const s = fieldScore(f, token);
        if (s > best) {
          best = s;
          matchedField = { key: f.field.key, value: f.field.value };
        }
      }
      if (best === 0 && p.notes.includes(token)) best = 20;
      if (best === 0) {
        if (SOFT.has(token)) continue;
        allMatched = false;
        break;
      }
      total += best;
    }

    if (allMatched && total > 0) results.push({ card, score: total, matchedField });
  }

  return results
    .sort((a, b) => b.score - a.score || +b.card.updatedAt - +a.card.updatedAt)
    .slice(0, limit);
}

// How much of the card's name the question covers (0–1). "hdfc bank account
// number" names all of "HDFC Bank Account" but only part of "Dad's Bank Accounts
// (ICICI & HDFC Bank)", so your own card's account number comes first even
// though the other card's field is called "HDFC Bank account number". The same
// for every field of a card, so it only orders cards.
const TITLE_COVERAGE_WEIGHT = 150;
function titleCoverage(p: Prepared, tokens: string[]) {
  const words = [...new Set(p.title.split(/[^\p{L}\p{N}']+/u).filter((w) => w.length > 1 && !STOP.has(w)))];
  if (words.length === 0) return 0;
  return words.filter((w) => tokens.some((t) => scoreText(w, t) > 0)).length / words.length;
}

/**
 * Answers: single details, e.g. "karnataka bank ifsc" → that card's IFSC field.
 * Every meaningful token must match the card (title, alias, tag, type) or the
 * field (name, its synonyms, or a non-secret value), and at least one must hit
 * the field itself — otherwise it's a card match, not an answer.
 */
export function searchFacts(cards: CardWithDetails[], query: string, limit = 8): FactMatch[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];

  const results: FactMatch[] = [];
  for (const card of cards) {
    const p = prepare(card);
    const subject = tokens.map((t) => subjectScore(p, t));
    const coverage = titleCoverage(p, tokens);
    for (const f of p.fields) {
      if (f.field.value === "") continue; // nothing to answer with
      let total = 0;
      let onField = 0;
      let ok = true;
      for (let i = 0; i < tokens.length; i++) {
        const fs = fieldScore(f, tokens[i]);
        const best = Math.max(subject[i], fs);
        if (best === 0) {
          if (SOFT.has(tokens[i])) continue;
          ok = false;
          break;
        }
        if (fs > 0) onField += fs;
        total += best;
      }
      if (ok && onField > 0) results.push({ card, field: f.field, score: total + onField * 0.5 + coverage * TITLE_COVERAGE_WEIGHT });
    }
  }

  return results
    .sort((a, b) => b.score - a.score || +b.card.updatedAt - +a.card.updatedAt || a.field.sortOrder - b.field.sortOrder)
    .slice(0, limit);
}
