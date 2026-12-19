import { useMemo, useState } from 'react';

const EMOTION_META = [
  { key: 'happy', label: '楽しい', emoji: '😄', color: '#facc15' },
  { key: 'joy', label: '喜び', emoji: '😊', color: '#22c55e' },
  { key: 'worry', label: '不安・心配', emoji: '😟', color: '#a855f7' },
  { key: 'fear', label: '怖い・恐怖', emoji: '😱', color: '#ef4444' },
  { key: 'sad', label: '悲しい・寂しい', emoji: '😭', color: '#3b82f6' },
];

function formatJstDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '日時不明';
  return date.toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function PostPinSheet({ sheet, onClose, onLoadMore }) {
  const [posts, setPosts] = useState(sheet.posts || []);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const hasMore = posts.length < sheet.total;
  const emotionCounts = useMemo(() => EMOTION_META
    .map((emotion) => ({ ...emotion, count: Number(sheet.emotionCounts?.[emotion.key] || 0) }))
    .filter((emotion) => emotion.count > 0), [sheet.emotionCounts]);

  async function loadMore() {
    if (!hasMore || isLoadingMore || !onLoadMore) return;
    setIsLoadingMore(true);
    try {
      const nextPosts = await onLoadMore(posts.length, 20);
      setPosts((current) => [...current, ...nextPosts]);
    } finally {
      setIsLoadingMore(false);
    }
  }

  function handleScroll(event) {
    const element = event.currentTarget;
    if (element.scrollHeight - element.scrollTop - element.clientHeight < 100) {
      loadMore();
    }
  }

  return (
    <div className="post-pin-sheet-backdrop" onClick={onClose}>
      <section
        className="post-pin-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={sheet.isCluster ? `${sheet.total}件の投稿` : '投稿の詳細'}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="post-pin-sheet-grabber" />
        <header className="post-pin-sheet-header">
          <div>
            <h2>{sheet.isCluster ? `${sheet.total}件の投稿` : '投稿の詳細'}</h2>
            {sheet.isCluster && (
              <div className="post-pin-emotion-summary" aria-label="感情別件数">
                {emotionCounts.map((emotion) => (
                  <span key={emotion.key} title={emotion.label}>
                    {emotion.emoji}{emotion.count}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button type="button" className="post-pin-sheet-close" onClick={onClose} aria-label="閉じる">×</button>
        </header>

        <div className="post-pin-sheet-list" onScroll={handleScroll}>
          {posts.map((post) => {
            const emotion = EMOTION_META.find((item) => item.key === post.emotion) || EMOTION_META[0];
            return (
              <article className="post-pin-row" key={post.id}>
                <div className="post-pin-row-heading">
                  <strong>{post.nickname || 'ユーザー'}</strong>
                  <span className="post-pin-row-emotion" style={{ color: emotion.color }}>
                    {emotion.emoji} {emotion.label}
                  </span>
                </div>
                <p className="post-pin-row-comment">{post.comment || 'コメントなし'}</p>
                <div className="post-pin-row-meta">
                  <span>{post.locationName || '場所未設定'}</span>
                  <time dateTime={post.createdAt}>{formatJstDate(post.createdAt)}</time>
                </div>
              </article>
            );
          })}
          {!posts.length && <p className="post-pin-sheet-loading">投稿を読み込み中...</p>}
          {isLoadingMore && <p className="post-pin-sheet-loading">続きを読み込み中...</p>}
          {!hasMore && posts.length > 0 && sheet.isCluster && (
            <p className="post-pin-sheet-end">すべての投稿を表示しました</p>
          )}
        </div>
      </section>
    </div>
  );
}

export default PostPinSheet;
