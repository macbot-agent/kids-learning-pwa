import { useMemo, useState } from 'react';
import {
  getLocalDateKey,
  loadNewsEntries,
  saveNewsEntry,
  type NewsJournalEntry
} from '../core/course';
import { soundFeedback } from '../core/sound';
import pilotNewsRaw from '../data/pilot-news.json';

interface NewsFact {
  icon: string;
  value: string;
  label: string;
}

export interface PilotNewsArticle {
  id: string;
  dateKey?: string;
  shortLabel?: string;
  category: string;
  title: string;
  whyImportant: string;
  facts: NewsFact[];
  keywords: string[];
  sourceName: string;
  sourceUrl: string;
}

const PILOT_NEWS = pilotNewsRaw as PilotNewsArticle[];

export function getTodayPilotArticle(date: Date = new Date()): PilotNewsArticle {
  const todayKey = getLocalDateKey(date);
  const exactMatch = PILOT_NEWS.find((a) => a.dateKey === todayKey);
  if (exactMatch) return exactMatch;
  const daySeed = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
  const idx = ((daySeed % PILOT_NEWS.length) + PILOT_NEWS.length) % PILOT_NEWS.length;
  return PILOT_NEWS[idx];
}

interface DailyNewsModalProps {
  onClose: () => void;
  onComplete: () => void;
}

export function DailyNewsModal({ onClose, onComplete }: DailyNewsModalProps) {
  const todayKey = useMemo(() => getLocalDateKey(), []);
  const defaultArticle = useMemo(() => getTodayPilotArticle(), []);
  const [articleIdx, setArticleIdx] = useState(() =>
    Math.max(0, PILOT_NEWS.findIndex((a) => a.id === defaultArticle.id))
  );

  const article = PILOT_NEWS[articleIdx] ?? defaultArticle;

  const existingEntry = useMemo(() => {
    const entries = loadNewsEntries();
    return entries.find((e) => e.dateKey === todayKey && e.articleId === article.id) ?? null;
  }, [todayKey, article.id]);

  const [selectedWords, setSelectedWords] = useState<string[]>(
    () => existingEntry?.selectedWords ?? []
  );
  const [summary, setSummary] = useState(() => existingEntry?.summary ?? '');
  const [question, setQuestion] = useState(() => existingEntry?.question ?? '');

  const toggleWord = (word: string) => {
    soundFeedback.playTap();
    setSelectedWords((prev) =>
      prev.includes(word) ? prev.filter((w) => w !== word) : [...prev, word]
    );
  };

  const handleSelectArticle = (nextIdx: number) => {
    soundFeedback.playTap();
    setArticleIdx(nextIdx);
    const nextArt = PILOT_NEWS[nextIdx];
    const entries = loadNewsEntries();
    const found = entries.find((e) => e.dateKey === todayKey && e.articleId === nextArt.id);
    setSelectedWords(found?.selectedWords ?? []);
    setSummary(found?.summary ?? '');
    setQuestion(found?.question ?? '');
  };

  const canComplete =
    selectedWords.length > 0 || summary.trim().length > 0 || question.trim().length > 0;

  const handleSaveAndComplete = () => {
    const entry: NewsJournalEntry = {
      id: `news_${todayKey}_${article.id}`,
      dateKey: todayKey,
      articleId: article.id,
      title: article.title,
      selectedWords,
      summary: summary.trim(),
      question: question.trim(),
      finishedAt: new Date().toISOString()
    };
    saveNewsEntry(entry);
    soundFeedback.playSuccess();
    onComplete();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="오늘의 신문">
      <div className="news-modal-card">
        <div className="news-modal-header">
          <div className="rule-badges">
            <span className="pill pill-teal">1단계 · 오늘의 신문</span>
            <span className="pill pill-amber">{article.category}</span>
          </div>
          <button
            type="button"
            className="btn-secondary touch-target"
            onClick={() => {
              soundFeedback.playTap();
              onClose();
            }}
          >
            닫기
          </button>
        </div>

        {/* 시범 기사 5장 중 다른 기사도 자유롭게 선택 가능 */}
        <div className="news-switcher" role="tablist" aria-label="오늘의 신문 카드 선택">
          {PILOT_NEWS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === articleIdx}
              className={`news-switch-tab touch-target ${idx === articleIdx ? 'is-active' : ''}`}
              onClick={() => handleSelectArticle(idx)}
            >
              {idx === articleIdx ? '● ' : ''}
              {item.shortLabel ?? item.category}
            </button>
          ))}
        </div>

        {/* 인포그래픽 카드 */}
        <section className="news-infographic">
          <h2 className="news-title">{article.title}</h2>
          <div className="news-facts-grid">
            {article.facts.map((fact) => (
              <div key={fact.value} className="news-fact-card">
                <span className="news-fact-icon" aria-hidden="true">
                  {fact.icon}
                </span>
                <strong className="news-fact-value">{fact.value}</strong>
                <span className="news-fact-label">{fact.label}</span>
              </div>
            ))}
          </div>
          <div className="news-why-box">
            <strong>왜 중요할까?</strong> {article.whyImportant}
          </div>
          <div className="news-source-row">
            <span className="news-source-name">출처: {article.sourceName}</span>
            <a
              href={article.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline touch-target news-link-btn"
            >
              기사 보러 가기 ↗
            </a>
          </div>
        </section>

        {/* 1분 기록 */}
        <section className="news-record-box">
          <div className="news-record-label">
            기억에 남는 핵심 단어를 1개 이상 눌러 골라보세요
          </div>
          <div className="choice-grid">
            {article.keywords.map((word) => (
              <button
                key={word}
                type="button"
                className={`choice-chip touch-target ${
                  selectedWords.includes(word) ? 'is-selected' : ''
                }`}
                onClick={() => toggleWord(word)}
              >
                #{word}
              </button>
            ))}
          </div>

          <div className="news-inputs-row">
            <input
              type="text"
              className="hint-thought-input"
              placeholder="한 줄 요약 (선택)"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
            <input
              type="text"
              className="hint-thought-input"
              placeholder="궁금한 것 1개 — 저녁에 아빠와 이야기해 봐요 (선택)"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>
        </section>

        <div className="modal-actions">
          <button
            type="button"
            className="btn-teal touch-target"
            disabled={!canComplete}
            onClick={handleSaveAndComplete}
          >
            {canComplete ? '오늘의 신문 완료하기 👣' : '핵심 단어를 1개 이상 골라주세요'}
          </button>
        </div>
      </div>
    </div>
  );
}
