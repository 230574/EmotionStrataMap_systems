import { useEffect, useState } from 'react'

export default function LoginScreen({ onShowRegister, onLoginSuccess, initialMessage = '', onMessageShown }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState(initialMessage)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (initialMessage && onMessageShown) {
      onMessageShown()
    }
  }, [initialMessage, onMessageShown])

  async function submit(event) {
    event.preventDefault()

    const nextErrors = {}
    if (!username.trim()) nextErrors.username = 'ユーザー名を入力してください'
    else if (!/^[A-Za-z0-9]{4,20}$/.test(username)) {
      nextErrors.username = 'ユーザー名は半角英数字4〜20文字で入力してください'
    }
    if (!password) nextErrors.password = 'パスワードを入力してください'
    else if (password.length < 8) nextErrors.password = 'パスワードは8文字以上で入力してください'

    setErrors(nextErrors)
    setMessage('')
    if (Object.keys(nextErrors).length) return

    setSubmitting(true)
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await response.json()
      if (!response.ok || data.status !== 'ok') {
        setMessage(data.message === 'アカウントがBANされています。'
          ? data.message
          : response.status === 400 || response.status === 401
            ? 'ユーザー名またはパスワードが正しくありません。'
            : 'ログインに失敗しました。時間をおいて再度お試しください。')
        return
      }
      onLoginSuccess(data)
    } catch {
      setMessage('サーバーに接続できません。時間をおいて再度お試しください。')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="form-content">
      <div className="auth-title">
        <div className="auth-title-lines" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p>感情の地層マップ</p>
      </div>
      <h2>ログイン</h2>

      <form onSubmit={submit} noValidate>
        <label htmlFor="login-username">ユーザー名</label>
        <input
          id="login-username"
          name="username"
          type="text"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value)
            setErrors((current) => ({ ...current, username: '' }))
          }}
          placeholder="半角英数字4〜20文字"
          autoComplete="username"
          aria-invalid={Boolean(errors.username)}
        />
        {errors.username && <p className="field-error">{errors.username}</p>}

        <label htmlFor="login-password">パスワード</label>
        <input
          id="login-password"
          name="password"
          type="password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            setErrors((current) => ({ ...current, password: '' }))
          }}
          placeholder="8文字以上"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password)}
        />
        {errors.password && <p className="field-error">{errors.password}</p>}

        {message && <p className="form-message" role="alert">{message}</p>}

        <button className="primary-button" type="submit" disabled={submitting}>
          {submitting ? 'ログイン中...' : 'ログイン'}
        </button>
      </form>

      <p className="form-switch">
        アカウントをお持ちでない方は
        <button type="button" className="text-link" onClick={onShowRegister}>新規登録</button>
      </p>
    </div>
  )
}
