import { useCallback, useEffect, useMemo, useState } from 'react'
import './AdminDashboard.css'

const emotionLabels = {
  happy: '楽しい',
  joy: '喜び',
  worry: '不安・心配',
  fear: '怖い・恐怖',
  sad: '悲しい・寂しい',
}

export default function AdminDashboard({ user, onLogout }) {
  const [tab, setTab] = useState('posts')
  const [posts, setPosts] = useState([])
  const [users, setUsers] = useState([])
  const [query, setQuery] = useState('')
  const [emotion, setEmotion] = useState('all')
  const [error, setError] = useState('')
  const [loadingPosts, setLoadingPosts] = useState(false)
  const [hasMorePosts, setHasMorePosts] = useState(true)

  const loadPosts = useCallback(async (page, replace = false) => {
    setLoadingPosts(true)
    try {
      const response = await fetch(`/api/posts?page=${page}&size=50`, { credentials: 'same-origin' })
      if (!response.ok) throw new Error('投稿を読み込めませんでした')
      const data = await response.json()
      setPosts(current => replace ? (data.posts || []) : [...current, ...(data.posts || [])])
      setHasMorePosts(Boolean(data.hasMore))
    } catch (loadError) { setError(loadError.message) }
    finally { setLoadingPosts(false) }
  }, [])

  useEffect(() => {
    loadPosts(0, true)
    fetch('/api/admin/users', { credentials: 'same-origin' }).then(r => r.json()).then(d => setUsers(d.users || [])).catch(() => {})
  }, [loadPosts])

  useEffect(() => {
    const container = document.querySelector('.admin-posts-table-wrap')
    if (!container || tab !== 'posts' || !hasMorePosts || loadingPosts) return
    const onScroll = () => { if (container.scrollTop + container.clientHeight >= container.scrollHeight - 120) loadPosts(Math.floor(posts.length / 50)) }
    container.addEventListener('scroll', onScroll)
    return () => container.removeEventListener('scroll', onScroll)
  }, [tab, hasMorePosts, loadingPosts, loadPosts, posts.length])

  async function toggleUserStatus(target) {
    const suspended = !target.deleted
    const response = await fetch(`/api/admin/users/${target.id}/status`, {
      method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suspended }),
    })
    if (!response.ok) { setError('ユーザー状態を更新できませんでした'); return }
    setUsers(items => items.map(item => item.id === target.id ? { ...item, deleted: suspended } : item))
  }
  const visiblePosts = useMemo(() => posts.filter(p => {
    const matchesText = [p.username, p.locationName, p.comment].join(' ').toLowerCase().includes(query.toLowerCase())
    return matchesText && (emotion === 'all' || p.emotion === emotion)
  }), [posts, query, emotion])

  async function deletePost(post) {
    if (!window.confirm('この投稿を削除しますか？')) return
    const response = await fetch(`/api/admin/posts/${post.id}`, { method: 'DELETE', credentials: 'same-origin' })
    if (!response.ok) { setError('投稿を削除できませんでした'); return }
    setPosts(items => items.filter(item => item.id !== post.id))
  }

  return <main className="admin-page">
    <header className="admin-topbar"><strong>🌈 感情の地層マップ</strong><nav><button className={tab === 'posts' ? 'active' : ''} onClick={() => setTab('posts')}>投稿管理</button><button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>ユーザー管理</button></nav><span className="admin-identity">●　{user.username === 'admin' ? '管理者' : user.nickname || user.username}　<button onClick={onLogout}>ログアウト</button></span></header>
    <section className="admin-content"><div className="admin-heading"><div><h1>{tab === 'posts' ? '投稿管理' : 'ユーザー管理'}</h1><p>{tab === 'posts' ? 'すべての投稿を確認し、利用規約に反する不適切な投稿を削除できます' : '登録ユーザーを確認できます'}</p></div><div className="admin-filters"><input value={query} onChange={e => setQuery(e.target.value)} placeholder="キーワードで検索" />{tab === 'posts' ? <select value={emotion} onChange={e => setEmotion(e.target.value)}><option value="all">すべての感情</option><option value="happy">楽しい</option><option value="joy">喜び</option><option value="worry">不安・心配</option><option value="fear">怖い・恐怖</option><option value="sad">悲しい・寂しい</option></select> : null}</div></div>
    {error && <p className="admin-error">{error}</p>}
    {tab === 'posts' ? <div className="admin-table-wrap admin-posts-table-wrap"><table><thead><tr><th>ID</th><th>投稿者</th><th>感情</th><th>場所</th><th>コメント</th><th>投稿日時</th><th>操作</th></tr></thead><tbody>{visiblePosts.map(p => <tr key={p.id}><td>P-{p.id}</td><td>{p.username}</td><td>{emotionLabels[p.emotion] || p.emotion}</td><td>{p.locationName || '—'}</td><td>{p.comment || '—'}</td><td>{p.createdAt ? new Date(p.createdAt).toLocaleString('ja-JP') : '—'}</td><td><button className="admin-delete" onClick={() => deletePost(p)}>削除</button></td></tr>)}</tbody></table>{loadingPosts && <p className="admin-loading">Loading more posts...</p>}{!loadingPosts && !hasMorePosts && <p className="admin-loading">All {visiblePosts.length} posts loaded</p>}</div> : <div className="admin-table-wrap"><table><thead><tr><th>ID</th><th>ユーザー名</th><th>権限</th><th>状態</th></tr></thead><tbody>{users.filter(u => [u.username, u.email].join(' ').toLowerCase().includes(query.toLowerCase())).map(u => <tr key={u.id}><td>{String(u.id).padStart(4, '0')}</td><td>{u.nickname || u.username}</td><td>{u.role === 'ADMIN' ? '管理者' : '一般ユーザー'}</td><td className="user-state-cell"><span className={u.deleted ? "user-state suspended" : "user-state active"}>{u.deleted ? "利用停止" : "利用中"}</span><select className="user-state-select" aria-label="利用状態" value={u.deleted ? "suspended" : "active"} onChange={e => toggleUserStatus(u)}><option value="active">利用中</option><option value="suspended">利用停止</option></select></td></tr>)}</tbody></table></div>}</section>
  </main>
}
