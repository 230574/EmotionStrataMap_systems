import { useState } from 'react';

function MyPostEditView({ post, emotionOptions, onCancel, onSave }) {
  const [emotion, setEmotion] = useState(post.emotionValue || 'happy');
  const [comment, setComment] = useState(post.comment || '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      await onSave({ emotion, comment });
    } catch (saveError) {
      setError(saveError?.message || '投稿を更新できませんでした');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="my-post-edit-page">
      <section className="my-post-edit-card">
        <div className="my-post-edit-heading">
          <div>
            <p className="my-post-edit-kicker">マイ投稿</p>
            <h1>投稿を編集</h1>
          </div>
          <button type="button" className="my-post-edit-back" onClick={onCancel} disabled={isSaving}>
            戻る
          </button>
        </div>

        <form className="my-post-edit-form" onSubmit={submit}>
          <div className="my-post-edit-location">
            <span>場所</span>
            <strong>{post.place}</strong>
          </div>

          <label htmlFor="edit-post-emotion">感情</label>
          <select
            id="edit-post-emotion"
            value={emotion}
            onChange={(event) => setEmotion(event.target.value)}
          >
            {emotionOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>

          <label htmlFor="edit-post-comment">コメント</label>
          <textarea
            id="edit-post-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={200}
            rows={6}
            placeholder="感じたことを書いてください"
          />
          <div className="my-post-edit-length">{comment.length}/200</div>

          {error && <p className="my-post-edit-error" role="alert">{error}</p>}

          <div className="my-post-edit-actions">
            <button type="button" className="my-post-edit-cancel" onClick={onCancel} disabled={isSaving}>
              キャンセル
            </button>
            <button type="submit" className="my-post-edit-save" disabled={isSaving}>
              {isSaving ? '保存中...' : '変更を保存'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}

export default MyPostEditView;
