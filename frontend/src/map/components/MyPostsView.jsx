function MyPostsView({ myPosts, loading, error, mypostSort, setMypostSort, onEdit, onDelete }) {
  const sortedPosts = [...myPosts].sort((left, right) => {
    const leftTime = new Date(left.createdAt || 0).getTime();
    const rightTime = new Date(right.createdAt || 0).getTime();
    return mypostSort === '古い順' ? leftTime - rightTime : rightTime - leftTime;
  });

  return (
    <div className="my-posts-page">
      <div className="my-posts-header">
        <div className="my-posts-title-wrap">
          <div className="my-posts-title">マイ投稿</div>
          <div className="my-posts-subtitle">自分が投稿したコメントを表示しています</div>
        </div>

        <div className="my-posts-actions">
          <div className="mini-count-box">投稿数 {myPosts.length}</div>
          <select
            value={mypostSort}
            onChange={(event) => setMypostSort(event.target.value)}
            className="myposts-sort"
            aria-label="投稿の並び順"
          >
            <option value="新しい順">新しい順</option>
            <option value="古い順">古い順</option>
          </select>
        </div>
      </div>

      {error && <p className="form-message" role="alert">{error}</p>}

      <div className="myposts-table-shell">
        <table className="myposts-table">
          <thead>
            <tr>
              <th>感情</th>
              <th>場所</th>
              <th>コメント</th>
              <th>投稿日時</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5}>投稿を読み込み中...</td></tr>
            ) : error ? (
              <tr><td colSpan={5}>投稿を表示できません</td></tr>
            ) : sortedPosts.length === 0 ? (
              <tr><td colSpan={5}>まだ投稿はありません</td></tr>
            ) : sortedPosts.map((item) => (
              <tr key={item.id}>
                <td>
                  <span className="emotion-pill" style={{ background: item.color }}>
                    {item.emotion}
                  </span>
                </td>
                <td>{item.place}</td>
                <td>{item.comment || 'コメントなし'}</td>
                <td>{item.date}</td>
                <td>
                  <div className="row-actions">
                    <button type="button" className="action-button edit-button" onClick={() => onEdit(item)}>
                      編集
                    </button>
                    <button type="button" className="action-button delete-button" onClick={() => onDelete(item)}>
                      削除
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default MyPostsView;
