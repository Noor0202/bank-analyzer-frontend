// bank-analyzer-frontend/src/components/ErrorPage.jsx

import React, { useEffect, useState } from 'react'

export default function ErrorPage({ error, resetErrorBoundary }) {
  const [copied, setCopied] = useState(false)

  // Log the error to console on mount for developer visibility
  useEffect(() => {
    console.group('[ErrorPage] Critical UI Error')
    console.error(error)
    console.groupEnd()
  }, [error])

  const handleCopyError = () => {
    const errorText = JSON.stringify(
      {
        message: error?.message || 'Unknown Error',
        stack: error?.stack,
        timestamp: new Date().toISOString()
      },
      null,
      2
    )
    navigator.clipboard.writeText(errorText)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'var(--color-background)',
      padding: '20px'
    }}>
      <div style={{
        backgroundColor: 'var(--color-surface)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-xl)',
        maxWidth: '520px',
        width: '100%',
        padding: '40px',
        textAlign: 'center',
        border: '1px solid var(--border-light)'
      }}>
        {/* Error Icon */}
        <div style={{
          width: '64px',
          height: '64px',
          backgroundColor: 'rgba(239, 68, 68, 0.1)', // Light red
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 24px auto'
        }}>
          <span className="material-icons" style={{ 
            fontSize: '32px', 
            color: 'var(--color-error)' 
          }}>
            error_outline
          </span>
        </div>

        {/* Heading */}
        <h1 style={{ 
          fontSize: '1.5rem', 
          fontWeight: '700', 
          marginBottom: '12px',
          color: 'var(--color-text-primary)'
        }}>
          Application Error
        </h1>

        {/* User Friendly Message */}
        <p style={{ 
          color: 'var(--color-text-secondary)',
          marginBottom: '24px',
          lineHeight: '1.5',
          fontSize: '0.95rem'
        }}>
          We encountered an unexpected issue while processing your request. 
          Please try refreshing the page.
        </p>

        {/* Technical Details (Collapsible) */}
        {error && (
          <div style={{ marginBottom: '24px', textAlign: 'left' }}>
            <details style={{ 
              backgroundColor: 'var(--color-background)', 
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-light)',
              overflow: 'hidden'
            }}>
              <summary style={{ 
                padding: '10px 15px', 
                cursor: 'pointer', 
                fontSize: '0.85rem',
                color: 'var(--color-text-secondary)',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span>View Technical Details</span>
                <button 
                  onClick={(e) => { e.preventDefault(); handleCopyError(); }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: copied ? 'var(--color-success)' : 'var(--color-primary)',
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <span className="material-icons" style={{ fontSize: '14px' }}>
                    {copied ? 'check' : 'content_copy'}
                  </span>
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </summary>
              <div style={{ 
                padding: '15px', 
                borderTop: '1px solid var(--border-light)',
                fontFamily: 'monospace',
                fontSize: '0.75rem',
                color: 'var(--color-error)',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                maxHeight: '150px',
                overflowY: 'auto'
              }}>
                <strong>{error.message || 'Unknown Error'}</strong>
                <br />
                <span style={{ color: 'var(--color-text-tertiary)' }}>
                  {error.stack || 'No stack trace available.'}
                </span>
              </div>
            </details>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button 
            className="btn btn-secondary"
            onClick={() => window.location.href = '/'}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <span className="material-icons" style={{ fontSize: '18px' }}>home</span>
            Home
          </button>
          
          <button 
            className="btn btn-primary"
            onClick={resetErrorBoundary || (() => window.location.reload())}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <span className="material-icons" style={{ fontSize: '18px' }}>refresh</span>
            Reload
          </button>
        </div>
      </div>
    </div>
  )
}