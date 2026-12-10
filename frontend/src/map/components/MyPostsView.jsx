function MyPostsView({ myPosts, mypostSort, setMypostSort }) {
  return (
    <div className="my-posts-page">
      <div className="my-posts-header">
        <div className="my-posts-title-wrap">
          <div className="my-posts-title">マイ投稿</div>
          <div className="my-posts-subtitle">自分が投稿した投稿は以下の通りです</div>
        </div>

        <div className="my-posts-actions">
          <div className="mini-count-box">5</div>
          <div className="mini-count-box">6</div>
          <div className="mini-count-box">3</div>
          <select
            value={mypostSort}
            onChange={(event) => setMypostSort(event.target.value)}
            className="myposts-sort"
          >
            <option>すべての投稿</option>
            <option>新しい順</option>
            <option>古い順</option>
          </select>
        </div>
      </div>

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
            {myPosts.map((item) => (
              <tr key={item.id}>
                <td>
                  <span className="emotion-pill" style={{ background: item.color }}>
                    {item.emotion}
                  </span>
                </td>
                <td>{item.place}</td>
                <td>{item.comment}</td>
                <td>{item.date}</td>
                <td>
                  <div className="row-actions">
                    <button type="button" className="action-button edit-button">編集</button>
                    <button type="button" className="action-button delete-button">削除</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="myposts-pagination">
        <button type="button" className="pager-button">‹</button>
        <button type="button" className="pager-button active">1</button>
        <button type="button" className="pager-button">2</button>
        <button type="button" className="pager-button">3</button>
        <button type="button" className="pager-button">10</button>
      </div>
    </div>
  );
}

export default MyPostsView;
