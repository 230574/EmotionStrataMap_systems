function SearchTabView({
  emotionOptions,
  keyword,
  selectedEmotionValues,
  fromDate,
  toDate,
  sortBy,
  isSearching,
  searchError,
  searchResults,
  onKeywordChange,
  onToggleEmotion,
  onFromDateChange,
  onToDateChange,
  onSortByChange,
  onSearch,
  onClearConditions,
  onFocusResult,
}) {
  const sortOptions = [
    { key: 'newest', label: '新しい順' },
    { key: 'oldest', label: '古い順' },
    { key: 'emotion', label: '感情順' },
  ];

  return (
    <div className="search-tab-view">
      <aside className="search-filter-panel">
        <div className="search-filter-header">
          <div className="filter-title">検索条件</div>
          <div className="filter-count-box">{selectedEmotionValues.length}</div>
        </div>

        <div className="filter-group">
          <label className="filter-label">場所・キーワードで検索</label>
          <input
            type="text"
            value={keyword}
            onChange={(event) => onKeywordChange(event.target.value)}
            placeholder="場所・キーワードで検索"
            className="filter-input"
          />
          <div className="filter-hint">例: 駅前, 公園</div>
        </div>

        <div className="filter-group">
          <label className="filter-label">感情カテゴリ</label>
          <div className="emotion-checklist">
            {emotionOptions.map((item) => (
              <label key={item.value}>
                <input
                  type="checkbox"
                  checked={selectedEmotionValues.includes(item.value)}
                  onChange={() => onToggleEmotion(item.value)}
                />
                {item.label}
              </label>
            ))}
          </div>
        </div>

        <div className="filter-group">
          <label className="filter-label">投稿期間</label>
          <div className="date-row">
            <input
              type="date"
              value={fromDate}
              onChange={(event) => onFromDateChange(event.target.value)}
              className="date-input"
            />
            <span>~</span>
            <input
              type="date"
              value={toDate}
              onChange={(event) => onToDateChange(event.target.value)}
              className="date-input"
            />
          </div>
        </div>

        <div className="filter-group">
          <label className="filter-label">並び順</label>
          <div className="tag-row">
            {sortOptions.map((option) => (
              <button
                key={option.key}
                type="button"
                className={`filter-tag ${sortBy === option.key ? 'active' : ''}`}
                onClick={() => onSortByChange(option.key)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group">
          <button type="button" className="apply-button" onClick={onSearch} disabled={isSearching}>
            {isSearching ? '検索中...' : 'この条件で検索'}
          </button>
          <button type="button" className="clear-button" onClick={onClearConditions} disabled={isSearching}>
            条件をクリア
          </button>
          {searchError && <div className="filter-hint" style={{ color: '#b91c1c' }}>{searchError}</div>}
        </div>
      </aside>

      <main className="search-result-panel">
        <div className="result-header">
          <div className="result-title">検索結果</div>
          <div className="result-count-box">{searchResults.length}件</div>
          <button type="button" className="list-toggle">リスト</button>
        </div>

        <div className="result-list">
          {searchResults.map((item, index) => (
            <div key={item.id} className="result-item">
              <div className="result-rank">{index + 1}</div>
              <div className="result-emotion-mark" style={{ background: item.color }} />
              <div className="result-main">
                <div className="result-title-row">
                  <span className="result-emotion-name">{item.emotion}</span>
                  <strong>{item.title}</strong>
                </div>
              </div>
              <p className="result-comment">{item.text}</p>
              <div className="result-actions">
                <span className="result-date">{item.date}</span>
                <button type="button" className="map-link" onClick={() => onFocusResult(item)}>地図で見る →</button>
              </div>
            </div>
          ))}
          {!isSearching && searchResults.length === 0 && (
            <div className="result-item result-item-empty">
              <div className="result-main">
                <div className="result-title-row">
                  <strong>検索結果はありません</strong>
                </div>
                <p>検索条件を変更して再度お試しください。</p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default SearchTabView;
