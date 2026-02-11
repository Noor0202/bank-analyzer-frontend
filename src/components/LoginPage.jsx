// bank-analyzer-frontend\src\components\LoginPage.jsx
import React, { useState } from 'react'
import api from '../utils/api'

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [isRegister, setIsRegister] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    console.log(`[Auth] Attempting ${isRegister ? 'Registration' : 'Login'} for user: ${username}`);

    try {
      if (isRegister) {
        await api.post('/api/auth/register', { username, password })
        console.log('[Auth] Registration successful, proceeding to login...');
      }

      const response = await api.post('/api/auth/login', { username, password })
      
      if (!response.data || !response.data.token) {
        throw new Error('Invalid response structure from server.')
      }

      const { token, userId, username: returnedUsername } = response.data

      // Persist token and update axios headers
      localStorage.setItem('token', token)
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`
      
      console.log('[Auth] Authentication successful.');
      onLogin(token, { userId, username: returnedUsername || username })
      
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message || 'An unexpected error occurred'
      
      console.error(`[Auth] Authentication Error: ${errorMessage}`, {
        status: err.response?.status,
        code: err.code
      });

      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo-box" style={{ marginBottom: '1rem' }}>
             <span className="material-icons" style={{ fontSize: '48px', color: 'var(--color-primary)' }}>
               account_balance
             </span>
          </div>
          <h1 className="login-title">Bank Analyzer</h1>
          <p className="login-subtitle">Secure Transaction Intelligence Platform</p>
        </div>

        {error && (
          <div className="alert alert-error" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="material-icons" style={{ fontSize: '18px' }}>error_outline</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label className="form-label" htmlFor="username">Username</label>
            <div style={{ position: 'relative' }}>
              <span className="material-icons" style={{ 
                position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)',
                fontSize: '20px', color: 'var(--color-slate-500)' 
              }}>
                person_outline
              </span>
              <input
                id="username"
                className="form-input"
                style={{ paddingLeft: '40px' }}
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Email or username"
                disabled={loading}
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <div style={{ position: 'relative' }}>
              <span className="material-icons" style={{ 
                position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)',
                fontSize: '20px', color: 'var(--color-slate-500)' 
              }}>
                lock_outline
              </span>
              <input
                id="password"
                className="form-input"
                style={{ paddingLeft: '40px' }}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={loading}
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg btn-full"
            disabled={loading}
            style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px' }}
          >
            {loading ? (
              <>
                <div className="spinner" style={{ width: '18px', height: '18px' }}></div>
                <span>Processing...</span>
              </>
            ) : (
              <>
                <span className="material-icons" style={{ fontSize: '20px' }}>
                  {isRegister ? 'person_add' : 'login'}
                </span>
                <span>{isRegister ? 'Create Account' : 'Sign In'}</span>
              </>
            )}
          </button>
        </form>

        <div className="login-footer" style={{ marginTop: '2rem', borderTop: '1px solid var(--color-gray-200)', paddingTop: '1.5rem' }}>
          {isRegister ? (
            <p style={{ color: 'var(--color-slate-500)', fontSize: '0.9rem' }}>
              Already have an account?{' '}
              <button
                type="button"
                className="btn-link"
                style={{ color: 'var(--color-primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}
                onClick={() => { setIsRegister(false); setError(null); }}
              >
                Sign in here
              </button>
            </p>
          ) : (
            <p style={{ color: 'var(--color-slate-500)', fontSize: '0.9rem' }}>
              New to the platform?{' '}
              <button
                type="button"
                className="btn-link"
                style={{ color: 'var(--color-primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}
                onClick={() => { setIsRegister(true); setError(null); }}
              >
                Create an account
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}