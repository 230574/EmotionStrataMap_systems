import { useEffect, useMemo, useState } from 'react';

const PREFECTURES = [
  '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県',
  '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県',
  '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県',
  '岐阜県', '静岡県', '愛知県', '三重県',
  '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県',
  '鳥取県', '島根県', '岡山県', '広島県', '山口県',
  '徳島県', '香川県', '愛媛県', '高知県',
  '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県',
  '沖縄県',
];

function AreaAnalysisView({
  areaEmotionOptions,
  selectedAreaEmotion,
  setSelectedAreaEmotion,
  selectedMunicipality,
  setSelectedMunicipality,
  municipalityOptions,
  analysisLevel,
  setAnalysisLevel,
  selectedRegion,
  setSelectedRegion,
  regionAnalysisCatalog,
  resolvedAnalysisLocation,
  analysisRankingRows,
}) {
  const [selectedYear, setSelectedYear] = useState('2026');
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [trendDataset, setTrendDataset] = useState({ labels: [], series: [], totalCount: 0, ratioByEmotion: {}, dominantEmotion: '楽しい' });
  const [isTrendLoading, setIsTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState('');

  const yearOptions = ['2024', '2025', '2026'];
  const monthOptions = ['all', ...Array.from({ length: 12 }, (_, index) => String(index + 1))];

  useEffect(() => {
    let isCancelled = false;

    async function loadTrendData() {
      setIsTrendLoading(true);
      setTrendError('');

      try {
        const params = new URLSearchParams({
          prefecture: selectedRegion || '',
          municipalityType: selectedMunicipality || '',
          year: selectedYear,
        });

        if (selectedMonth !== 'all') {
          params.set('month', selectedMonth);
        }

        const response = await fetch(`/api/analysis/emotion-trend?${params.toString()}`);
        const data = await response.json().catch(() => ({}));

        if (!response.ok || data?.status !== 'ok') {
          throw new Error(data?.message || '感情傾向の取得に失敗しました');
        }

        if (isCancelled) return;

        setTrendDataset({
          labels: Array.isArray(data?.labels) ? data.labels : [],
          series: Array.isArray(data?.series) ? data.series : [],
          totalCount: Number(data?.totalCount) || 0,
          ratioByEmotion: data?.ratioByEmotion || {},
          dominantEmotion: data?.dominantEmotion || '楽しい',
        });
      } catch (error) {
        if (isCancelled) return;
        setTrendError(error?.message || '感情傾向の取得に失敗しました');
        setTrendDataset({ labels: [], series: [], totalCount: 0, ratioByEmotion: {}, dominantEmotion: '楽しい' });
      } finally {
        if (!isCancelled) {
          setIsTrendLoading(false);
        }
      }
    }

    loadTrendData();

    return () => {
      isCancelled = true;
    };
  }, [selectedRegion, selectedMunicipality, selectedYear, selectedMonth]);

  const chartWidth = 860;
  const chartHeight = 250;
  const chartPadding = { top: 20, right: 12, bottom: 34, left: 36 };
  const plotWidth = chartWidth - chartPadding.left - chartPadding.right;
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const xStep = trendDataset.labels.length > 1 ? plotWidth / (trendDataset.labels.length - 1) : 0;

  const emotionColorMap = Object.fromEntries(areaEmotionOptions.map((item) => [item.label, item.color]));
  const emotionColorAliases = {
    '不安・心配': emotionColorMap['不安'] || '#9f7aea',
    '悲しい・寂しい': emotionColorMap['悲しい'] || '#60a5fa',
  };
  const getEmotionColor = (label) => emotionColorAliases[label] || emotionColorMap[label] || '#cbd5e1';

  const trendLines = (trendDataset.series || []).map((item) => {
    const points = item.values.map((value, index) => {
      const x = chartPadding.left + index * xStep;
      const y = chartPadding.top + (1 - value / 100) * plotHeight;
      return `${x},${y}`;
    });

    return {
      label: item.label,
      color: getEmotionColor(item.label),
      points: points.join(' '),
      latest: item.values[item.values.length - 1] ?? 0,
    };
  });
  const selectedEmotionMetric = Number(trendDataset?.ratioByEmotion?.[selectedAreaEmotion] ?? 0);

  const sortedBreakdown = useMemo(() => {
    const source = trendDataset?.ratioByEmotion || {};
    return Object.entries(source)
      .map(([label, value]) => [label, Number(value) || 0])
      .sort((a, b) => b[1] - a[1]);
  }, [trendDataset]);

  return (
    <div className="area-analysis-page">
      <div className="analysis-header">
        <div className="analysis-title">エリア別分析</div>
        <div className="analysis-selects">
          <select
            value={selectedRegion}
            onChange={(event) => setSelectedRegion(event.target.value)}
            className="analysis-select"
          >
            {PREFECTURES.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="analysis-content">
        <aside className="analysis-ranking-panel">
          <div className="analysis-panel-header">
            <div className="panel-label">{selectedRegion}の{selectedAreaEmotion}ランキング</div>
            <div className="analysis-panel-controls">
              <select
                value={selectedAreaEmotion}
                onChange={(event) => setSelectedAreaEmotion(event.target.value)}
                className="analysis-select ranking-emotion-select"
              >
                {areaEmotionOptions.map((item) => (
                  <option key={item.value} value={item.label}>{item.label}</option>
                ))}
              </select>
              {(municipalityOptions || []).length > 1 ? (
                <select
                  value={selectedMunicipality}
                  onChange={(event) => setSelectedMunicipality(event.target.value)}
                  className="analysis-select ranking-emotion-select"
                >
                  {municipalityOptions.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              ) : null}
            </div>
          </div>

          <div className="area-ranking-list">
            {analysisRankingRows.map((item, index) => (
              <div key={`${selectedAreaEmotion}-${item.area}`} className="area-ranking-row">
                <div className="area-rank-badge">{index + 1}</div>
                <div className="area-rank-line">
                  <div className="area-rank-meta">
                    <span className="area-name">{item.area}</span>
                    <span className="area-count">{item.count ? `${item.count.toLocaleString()}件` : 'なし'}</span>
                  </div>
                  <div className="area-progress-track">
                    <span
                      className="area-progress-fill"
                      style={{ width: `${Math.max(item.share ?? 0, 0)}%`, background: areaEmotionOptions.find((emotion) => emotion.label === selectedAreaEmotion)?.color || '#1dc9a8' }}
                    />
                  </div>
                </div>
                <div className="area-percent">{item.share ?? 0}%</div>
              </div>
            ))}
          </div>
        </aside>

        <main className="analysis-trend-panel">
          <div className="analysis-panel-header">
            <div className="panel-label">{selectedRegion}の感情傾向</div>
            <div className="analysis-panel-controls">
              <select
                value={selectedYear}
                onChange={(event) => setSelectedYear(event.target.value)}
                className="analysis-select trend-control-select"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>{year}年</option>
                ))}
              </select>
              <select
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
                className="analysis-select trend-control-select"
              >
                {monthOptions.map((month) => (
                  <option key={month} value={month}>{month === 'all' ? '年間' : `${month}月`}</option>
                ))}
              </select>
              <div className="panel-count">{selectedEmotionMetric}%</div>
            </div>
          </div>

          {trendError ? <div className="search-error">{trendError}</div> : null}

          <div className="trend-visualization">
            <div className="line-chart-wrapper">
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="line-chart-svg" role="img" aria-label="感情推移折れ線グラフ">
                {[0, 25, 50, 75, 100].map((tick) => {
                  const y = chartPadding.top + (1 - tick / 100) * plotHeight;
                  return (
                    <g key={`tick-${tick}`}>
                      <line x1={chartPadding.left} y1={y} x2={chartWidth - chartPadding.right} y2={y} className="line-chart-grid" />
                      <text x={chartPadding.left - 10} y={y + 4} className="line-chart-axis-label">{tick}</text>
                    </g>
                  );
                })}

                {trendDataset.labels.map((label, index) => {
                  const x = chartPadding.left + index * xStep;
                  return (
                    <text key={`xlabel-${label}-${index}`} x={x} y={chartHeight - 8} className="line-chart-axis-label line-chart-x-label">
                      {label}
                    </text>
                  );
                })}

                {trendLines.map((line) => (
                  <g key={`line-${line.label}`}>
                    <polyline points={line.points} fill="none" stroke={line.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    <circle
                      cx={line.points.split(' ').pop()?.split(',')[0]}
                      cy={line.points.split(' ').pop()?.split(',')[1]}
                      r="4"
                      fill={line.color}
                    />
                  </g>
                ))}
              </svg>

              {isTrendLoading ? <div className="line-chart-loading">集計中...</div> : null}

              <div className="line-chart-legend">
                {trendLines.map((line) => (
                  <div key={`legend-${line.label}`} className="line-chart-legend-item">
                    <span className="line-chart-legend-dot" style={{ background: line.color }} />
                    <span>{line.label}</span>
                    <strong>{line.latest}%</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="trend-metric-grid">
            <div className="metric-card">
              <span>投票数</span>
              <strong>{(trendDataset.totalCount || 0).toLocaleString()}件</strong>
            </div>
            <div className="metric-card">
              <span>{selectedAreaEmotion}の割合</span>
              <strong>{selectedEmotionMetric}%</strong>
            </div>
            <div className="metric-card">
              <span>不安の割合</span>
              <strong>{Number(trendDataset?.ratioByEmotion?.['不安・心配'] ?? 0)}%</strong>
            </div>
            <div className="metric-card wide-card">
              <span>最も多い感情</span>
              <strong>{trendDataset?.dominantEmotion || '楽しい'}</strong>
            </div>
          </div>

          <div className="emotion-breakdown">
            {sortedBreakdown
              .map(([label, value]) => {
                const color = getEmotionColor(label);

                return (
                  <div key={`${selectedRegion}-breakdown-${label}`} className="breakdown-row">
                    <div className="breakdown-label">
                      <span className="breakdown-dot" style={{ background: color }} />
                      <span>{label}</span>
                    </div>
                    <div className="breakdown-track">
                      <span className="breakdown-fill" style={{ width: `${value}%`, background: color }} />
                    </div>
                    <strong>{value}%</strong>
                  </div>
                );
              })}
          </div>

          <div className="emotion-tag-row">
            {sortedBreakdown.map(([label, value]) => (
              <div key={`${selectedRegion}-tag-${label}`} className="emotion-tag" style={{ background: getEmotionColor(label) }}>
                {label} {value}%
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}

export default AreaAnalysisView;
