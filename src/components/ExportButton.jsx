// bank-analyzer-frontend/src/components/ExportButton.jsx

import React, { useState } from 'react'
import api from '../utils/api'

export default function ExportButton({ uploadId, tags, filters }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState('')

  const handleExport = async () => {
    // 1. Validation
    if (!uploadId) {
      console.error('[ExportButton] Validation failed: Missing uploadId')
      setError('Cannot export: No file selected.')
      return
    }

    setLoading(true)
    setError(null)
    setSuccess('')

    try {
      console.log(`[ExportButton] Starting export for Upload ID: ${uploadId}`)

      const payload = {
        uploadId,
        tags: tags && tags.length > 0 ? tags : ['All'],
        startDate: filters?.startDate || '1900-01-01',
        endDate: filters?.endDate || '2099-12-31'
      }

      // 2. API Call
      const response = await api.post(
        '/api/analysis/export',
        payload,
        { responseType: 'blob' } // Important: Expect binary data
      )

      // 3. Blob Validation
      if (!response.data || response.data.size === 0) {
        throw new Error('Server returned an empty file.')
      }

      // 4. Download Trigger
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      // Use strict ISO date for filename to avoid character issues
      const filename = `Analysis_${new Date().toISOString().split('T')[0]}.xlsx`
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      
      // Cleanup
      link.parentNode.removeChild(link)
      window.URL.revokeObjectURL(url)

      setSuccess('Export completed successfully!')
      console.log('[ExportButton] Download initiated successfully.')
      
      setTimeout(() => setSuccess(''), 3000)

    } catch (err) {
      console.error('[ExportButton] Export failed:', err)
      
      let errorMessage = 'Export failed. Please try again.'

      // Handle specific case where backend returns JSON error wrapped in a Blob
      if (err.response?.data instanceof Blob && err.response.data.type === 'application/json') {
        try {
          const text = await err.response.data.text()
          const json = JSON.parse(text)
          errorMessage = json.error || errorMessage
        } catch (parseErr) {
          console.error('[ExportButton] Failed to parse error blob:', parseErr)
        }
      } else if (err.response?.data?.error) {
        errorMessage = err.response.data.error
      } else if (err.message) {
        errorMessage = err.message
      }

      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="export-section" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
        <div style={{ 
          width: '40px', 
          height: '40px', 
          borderRadius: '50%', 
          backgroundColor: 'var(--color-background)', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center' 
        }}>
          <span className="material-icons" style={{ fontSize: '24px', color: 'var(--color-primary)' }}>
            table_view
          </span>
        </div>
        <div>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            Export Report
          </h3>
          <small style={{ color: 'var(--text-secondary)' }}>
            Download analysis as Excel (.xlsx)
          </small>
        </div>
      </div>

      <div className="export-info" style={{ marginBottom: '16px' }}>
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
          Generate a detailed spreadsheet containing all currently filtered transactions, including category breakdowns and summary statistics.
        </p>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="material-icons" style={{ fontSize: '20px' }}>error_outline</span>
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="material-icons" style={{ fontSize: '20px' }}>check_circle</span>
          <span>{success}</span>
        </div>
      )}

      <button
        onClick={handleExport}
        disabled={loading}
        className="btn btn-success btn-lg btn-full"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
      >
        {loading ? (
          <>
            <div className="spinner" style={{ width: '16px', height: '16px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff' }}></div>
            <span>Generating...</span>
          </>
        ) : (
          <>
            <span className="material-icons" style={{ fontSize: '20px' }}>file_download</span>
            <span>Download Excel Report</span>
          </>
        )}
      </button>
    </div>
  )
}