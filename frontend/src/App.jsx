import { useEffect, useState } from 'react'
import './App.css'
import BrandPanel from './components/BrandPanel'
import LoginScreen from './components/LoginScreen'
import RegisterScreen from './components/RegisterScreen'
import MapPanel from './MapPanel'
import AdminDashboard from './components/AdminDashboard'

function App() {
  const [screen, setScreen] = useState('login')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [registrationMessage, setRegistrationMessage] = useState('')

  useEffect(() => {
    fetch('/api/me', { credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) return null
        return response.json()
      })
      .then((data) => setUser(data?.user ?? null))
      .finally(() => setLoading(false))
  }, [])

  async function logout() {
    try {
      await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' })
    } finally {
      setUser(null)
      setScreen('login')
    }
  }

  function loginSuccess(data) {
    setUser(data.user)
  }

  if (loading) {
    return (
      <main className="auth-page">
        <div className="loading-card">読み込み中...</div>
      </main>
    )
  }

  if (user) {
    const isAdmin = user.role === 'ADMIN'
    if (!isAdmin) {
      return <MapPanel onLogout={logout} user={user} />
    }
    return <AdminDashboard user={user} onLogout={logout} />
  }

  return (
    <main className="auth-page">
      <section className={`auth-card ${screen === 'register' ? 'register-card' : ''}`}>
        <BrandPanel />
        <div className="form-panel">
          {screen === 'login' ? (
            <LoginScreen
              onShowRegister={() => setScreen('register')}
              onLoginSuccess={loginSuccess}
              initialMessage={registrationMessage}
              onMessageShown={() => setRegistrationMessage('')}
            />
          ) : (
            <RegisterScreen
              onShowLogin={() => setScreen('login')}
              onRegistrationSuccess={(message) => {
                setRegistrationMessage(message)
                setScreen('login')
              }}
            />
          )}
        </div>
      </section>
    </main>
  )
}

export default App

import './Auth.css'

