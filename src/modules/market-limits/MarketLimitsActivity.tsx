import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DIFFICULTY_LABELS,
  type ActivityItem,
  type ActivityProps
} from '../../core/activity';
import { createResultId } from '../../core/localStore';
import { soundFeedback } from '../../core/sound';
import { useActiveDuration } from '../../core/useActiveDuration';
import { HintPanel } from '../../components/HintPanel';
import { TopBar } from '../../components/TopBar';
import defaultPacksRaw from '../../data/market-limits.json';
import {
  MARKET_ZONE_LABELS,
  buildMarketLimitsOutcome,
  countMarketZones,
  getCounterQuestion,
  type MarketPackConfig,
  type MarketZone
} from './logic';

const DEFAULT_PACKS = defaultPacksRaw as unknown as ActivityItem<MarketPackConfig>[];

function initPlacements(config: MarketPackConfig): Record<string, MarketZone> {
  const map: Record<string, MarketZone> = {};
  for (const card of config.cards) {
    map[card.id] = 'tray';
  }
  return map;
}

const ZONES: readonly Exclude<MarketZone, 'tray'>[] = ['ok', 'conditional', 'no'];

export default function MarketLimitsActivity({ store, childLabel, onExit }: ActivityProps) {
  const [activePackId, setActivePackId] = useState<string>(DEFAULT_PACKS[0].id);

  const activePack = useMemo(
    () => DEFAULT_PACKS.find((p) => p.id === activePackId) ?? DEFAULT_PACKS[0],
    [activePackId]
  );
  const config = activePack.config;

  const [placements, setPlacements] = useState<Record<string, MarketZone>>(() =>
    initPlacements(config)
  );
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [lastPlacedCardId, setLastPlacedCardId] = useState<string | null>(null);
  const [reflectionText, setReflectionText] = useState('');
  const [revealedHint, setRevealedHint] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const { reset: resetDuration, getDurationSec } = useActiveDuration();

  const resetPack = useCallback(
    (nextConfig: MarketPackConfig) => {
      setPlacements(initPlacements(nextConfig));
      setSelectedCardId(null);
      setLastPlacedCardId(null);
      setReflectionText('');
      setRevealedHint(0);
      setSavedNotice(null);
      resetDuration();
    },
    [resetDuration]
  );

  useEffect(() => {
    resetPack(activePack.config);
  }, [activePack, resetPack]);

  const counts = useMemo(() => countMarketZones(placements), [placements]);

  const moveCard = (cardId: string, zone: MarketZone) => {
    soundFeedback.playPlace();
    setPlacements((prev) => ({ ...prev, [cardId]: zone }));
    setSelectedCardId(null);
    setLastPlacedCardId(zone === 'tray' ? null : cardId);
    setSavedNotice(null);
  };

  const handleZoneTap = (zone: MarketZone, e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.market-card-chip')) {
      return;
    }
    if (selectedCardId) {
      moveCard(selectedCardId, zone);
    }
  };

  const lastCard = useMemo(
    () => config.cards.find((c) => c.id === lastPlacedCardId),
    [config.cards, lastPlacedCardId]
  );
  const lastZone = lastPlacedCardId ? placements[lastPlacedCardId] : undefined;
  const counterQuestion = getCounterQuestion(lastCard, lastZone);

  const handleSave = async () => {
    const outcome = buildMarketLimitsOutcome(placements, reflectionText, activePack.id);
    await store.saveResult({
      id: createResultId('ml'),
      child_label: childLabel,
      module_id: 'market-limits',
      subject: 'philosophy',
      interaction_type: 'dilemma',
      item_id: activePack.id,
      outcome_type: outcome.outcome_type,
      is_solved: outcome.is_solved,
      reflection_text: outcome.reflection_text,
      attempts: 1,
      duration_sec: getDurationSec(),
      max_hint_level: revealedHint,
      detail_json: outcome.detail_json,
      finished_at: new Date().toISOString()
    });
    soundFeedback.playSuccess();
    setSavedNotice('내 가치 기준을 기록했어요! 반대 질문을 보고 생각을 바꿔 봐도 좋아요.');
  };

  const cardsInZone = (zone: MarketZone) => config.cards.filter((c) => placements[c.id] === zone);

  return (
    <div className="app-shell">
      <TopBar title="돈으로 살 수 있을까?" subtitle={activePack.title} showBack onBack={onExit} />

      <div className="activity-workspace">
        <main className="board-pane">
          <div className="problem-selector-row" role="tablist" aria-label="주제 팩 선택">
            {DEFAULT_PACKS.map((pack) => (
              <button
                key={pack.id}
                type="button"
                role="tab"
                aria-selected={activePack.id === pack.id}
                className={`problem-tab touch-target ${activePack.id === pack.id ? 'is-active' : ''}`}
                onClick={() => {
                  soundFeedback.playTap();
                  setActivePackId(pack.id);
                }}
              >
                {pack.title}
              </button>
            ))}
          </div>

          <div className="rule-banner">
            <div className="rule-badges">
              <span className="pill pill-blue">{config.bookTitle}</span>
              <span className="pill pill-teal">{DIFFICULTY_LABELS[activePack.difficulty]} · 정답 없는 분류</span>
              <span className="pill pill-amber">
                분류 {counts.placedTotal} / {config.cards.length}장
              </span>
            </div>
          </div>

          <div className="board-card">
            <div className="market-stage">
              <div className="dilemma-story-box">{config.intro}</div>

              {/* 3개 가치 구역 */}
              <div className="market-zones-grid">
                {ZONES.map((zone) => (
                  <div
                    key={zone}
                    className={`market-zone is-${zone} ${selectedCardId ? 'is-drop-target' : ''}`}
                    onClick={(e) => handleZoneTap(zone, e)}
                  >
                    <div className="market-zone-header">
                      <span>{MARKET_ZONE_LABELS[zone]}</span>
                      <span className="market-zone-count">{cardsInZone(zone).length}장</span>
                    </div>
                    <div className="market-zone-cards">
                      {cardsInZone(zone).map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          className={`market-card-chip touch-target ${
                            lastPlacedCardId === card.id ? 'is-focused' : ''
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            soundFeedback.playTap();
                            if (selectedCardId === card.id) {
                              moveCard(card.id, 'tray');
                            } else {
                              setSelectedCardId(card.id);
                              setLastPlacedCardId(card.id);
                            }
                          }}
                        >
                          <div className="market-card-top">
                            <strong>{card.title}</strong>
                            <span className="market-price-tag">{card.priceTag}</span>
                          </div>
                          <span className="market-card-desc">{card.description}</span>
                        </button>
                      ))}
                      {cardsInZone(zone).length === 0 && (
                        <span className="market-zone-empty">
                          {selectedCardId ? '여기를 탭해 놓기' : '비어 있음'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* 카드 보관함 */}
              <div className="coin-tray" onClick={(e) => handleZoneTap('tray', e)}>
                <div className="coin-tray-header">
                  <span>상황 카드 보관함 ({cardsInZone('tray').length}장 남음)</span>
                  <span>
                    {selectedCardId
                      ? '위 3개 구역 중 한 곳을 탭해 옮겨보세요 (보관함 탭 시 되돌리기)'
                      : '카드를 탭해서 고른 뒤 내 생각에 맞는 구역에 놓아보세요'}
                  </span>
                </div>
                <div className="market-tray-list">
                  {cardsInZone('tray').map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      className={`market-card-chip touch-target ${
                        selectedCardId === card.id ? 'is-selected' : ''
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        soundFeedback.playTap();
                        setSelectedCardId((prev) => (prev === card.id ? null : card.id));
                      }}
                    >
                      <div className="market-card-top">
                        <strong>{card.title}</strong>
                        <span className="market-price-tag">{card.priceTag}</span>
                      </div>
                      <span className="market-card-desc">{card.description}</span>
                    </button>
                  ))}
                  {cardsInZone('tray').length === 0 && (
                    <span className="hint-empty">
                      모든 카드를 분류했어요! 놓인 카드를 다시 탭하면 다른 구역으로 옮길 수 있어요.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>

        <aside className="side-pane">
          <section className="side-card">
            <h3>반대 관점 질문</h3>
            {counterQuestion && lastCard && lastZone && lastZone !== 'tray' ? (
              <div className="twist-box">
                <div className="twist-badge">
                  「{lastCard.title}」 → {MARKET_ZONE_LABELS[lastZone]}
                </div>
                <p className="twist-question">{counterQuestion}</p>
              </div>
            ) : (
              <p className="hint-empty">
                카드를 세 구역 중 한 곳에 놓으면, 내 생각을 한 번 더 뒤집어 볼 수 있는 반대 질문이
                이곳에 나타나요.
              </p>
            )}
          </section>

          <section className="side-card">
            <h3>나만의 경계 정리하기</h3>
            <p className="side-desc">{config.reflectionPrompt}</p>
            <textarea
              className="reflection-input"
              placeholder="내 기준을 짧게 한 줄로 남겨보세요 (선택)"
              value={reflectionText}
              onChange={(e) => setReflectionText(e.target.value)}
            />
            <button
              type="button"
              className="btn-teal touch-target"
              disabled={counts.placedTotal === 0}
              onClick={() => void handleSave()}
            >
              내 분류와 생각 기록하기
            </button>
            {savedNotice && <div className="mirror-feedback">{savedNotice}</div>}
          </section>

          <HintPanel
            hints={activePack.hints}
            revealedLevel={revealedHint}
            onRevealNext={() => setRevealedHint((prev) => Math.min(3, prev + 1))}
          />
        </aside>
      </div>
    </div>
  );
}
