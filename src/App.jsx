// bank-analyzer-frontend\src\App.jsx

import React, { useState, useEffect } from 'react'
import './styles/global.css'
import LoginPage from './components/LoginPage'
import Dashboard from './components/Dashboard'
import api from './utils/api'
import './App.css'

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (token) {
      verifyToken()
    } else {
      setLoading(false)
    }
  }, [token])

  const verifyToken = async () => {
    try {
      const response = await api.get('/api/auth/verify')
      setUser(response.data)
      setLoading(false)
    } catch (error) {
      console.error('Token verification failed:', error)
      localStorage.removeItem('token')
      api.defaults.headers.common['Authorization'] = ''
      setToken(null)
      setUser(null)
      setLoading(false)
    }
  }

  const handleLogin = (newToken, userData) => {
    localStorage.setItem('token', newToken)
    api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`
    setToken(newToken)
    setUser(userData)
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    api.defaults.headers.common['Authorization'] = ''
    setToken(null)
    setUser(null)
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    )
  }

  return (
    <div className="app">
      {!token || !user ? (
        <LoginPage onLogin={handleLogin} />
      ) : (
        <Dashboard user={user} onLogout={handleLogout} />
      )}
    </div>
  )
}

export default App
