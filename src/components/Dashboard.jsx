// bank-analyzer-frontend/src/components/Dashboard.jsx

import React, { useState, useEffect } from 'react'
import UploadPage from './UploadPage'
import AnalysisView from './AnalysisView'
import UploadedDataView from './UploadedDataView'
import VisualsPanel from './VisualsPanel'
import ErrorPage from './ErrorPage' // ✅ Import ErrorPage
import api from '../utils/api'

// Internal Wrapper Component to fetch data for Visuals
const VisualsViewWrapper = ({ uploadId }) => {
  const [data, setData] = useState({ transactions: [], tags: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      setError(null)
      try {
        const response = await api.get(`/api/uploads/raw-data/${uploadId}`)
        const txs = response.data.transactions
        
        // Extract unique tags
        const uniqueTags = new Set()
        txs.forEach(tx => {
          if (tx.tags && tx.tags.trim()) uniqueTags.add(tx.tags.trim())
        })
        
        setData({ 
          transactions: txs, 
          tags: Array.from(uniqueTags).sort() 
        })
      } catch (err) {
        console.error('[Dashboard:Visuals] Failed to load data:', err)
        setError(err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [uploadId])

  if (loading) return (
    <div className="card flex-center" style={{ height: 'calc(100vh - 140px)', flexDirection: 'column', gap: '1rem', alignItems: 'center', justifyContent: 'center' }}>
      <div className="spinner spinner-lg"></div>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 500 }}>
        Generating Visualization...
      </p>
    </div>
  )

  if (error) {
    return (
      <div className="card" style={{ height: 'calc(100vh - 140px)', padding: '2rem' }}>
        <ErrorPage error={error} resetErrorBoundary={() => window.location.reload()} />
      </div>
    )
  }

  return (
    <div className="card" style={{ height: 'calc(100vh - 140px)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--space-4)' }}>
            <VisualsPanel 
                transactions={data.transactions}
                allTags={data.tags}
                filters={{}} 
                onSelectTag={() => {}} 
            />
        </div>
    </div>
  )
}

export default function Dashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState('upload')
  const [uploads, setUploads] = useState([])
  const [selectedUpload, setSelectedUpload] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadUploads()
  }, [])

  const loadUploads = async () => {
    setLoading(true)
    try {
      const response = await api.get('/api/uploads/list')
      setUploads(response.data)
      if (response.data.length > 0 && !selectedUpload) {
        setSelectedUpload(response.data[0].id)
      }
    } catch (err) {
      console.error('[Dashboard] Failed to load uploads:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleUploadSuccess = (uploadData) => {
    const newUpload = {
      id: uploadData.uploadId,
      filename: uploadData.filename,
      upload_date: new Date().toISOString()
    }
    setUploads([newUpload, ...uploads])
    setSelectedUpload(uploadData.uploadId)
    setActiveTab('data')
  }

  const deleteUpload = async (uploadId) => {
    if (window.confirm('Are you sure you want to delete this file? This action cannot be undone.')) {
      try {
        await api.delete(`/api/uploads/delete/${uploadId}`)
        setUploads(uploads.filter((u) => u.id !== uploadId))
        if (selectedUpload === uploadId) {
          setSelectedUpload(uploads[0]?.id || null)
          // If no uploads left, go to upload tab
          if (uploads.length <= 1) setActiveTab('upload') 
        }
      } catch (err) {
        console.error('[Dashboard] Failed to delete:', err)
        alert('Failed to delete file. Please try again.')
      }
    }
  }

  return (
    <div className="dashboard">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
          <h3 className="sidebar-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="material-icons" style={{ fontSize: '20px', color: 'var(--color-primary)' }}>folder_shared</span>
            Your Files
          </h3>
          <button 
            onClick={onLogout} 
            className="btn btn-secondary btn-sm btn-icon" 
            title="Logout"
            style={{ padding: '6px' }}
          >
            <span className="material-icons" style={{ fontSize: '18px' }}>logout</span>
          </button>
        </div>

        {loading ? (
          <div className="loading-state" style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-tertiary)' }}>
            <div className="spinner" style={{ margin: '0 auto 10px' }}></div>
            <small>Syncing files...</small>
          </div>
        ) : uploads.length === 0 ? (
          <div className="empty-state-sidebar" style={{
            padding: 'var(--space-6)',
            color: 'var(--text-secondary)',
            textAlign: 'center',
            background: 'var(--color-background)',
            borderRadius: 'var(--radius-lg)',
            border: '1px dashed var(--border-light)'
          }}>
            <span className="material-icons" style={{ fontSize: '32px', color: 'var(--text-tertiary)', marginBottom: '8px' }}>
              folder_open
            </span>
            <p className="m-0" style={{ fontWeight: 500, fontSize: '0.9rem' }}>No files found</p>
            <small style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem', display: 'block', marginTop: '4px' }}>
              Upload a statement to begin
            </small>
          </div>
        ) : (
          <div className="uploads-list" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {uploads.map((upload) => (
              <div
                key={upload.id}
                className={`sidebar-item ${selectedUpload === upload.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedUpload(upload.id)
                  setActiveTab('analysis')
                }}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                }}
              >
                <span className="material-icons" style={{ 
                    fontSize: '20px', 
                    color: selectedUpload === upload.id ? 'white' : 'var(--text-tertiary)' 
                }}>
                    description
                </span>
                
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ 
                      fontWeight: 500, 
                      fontSize: '0.9rem',
                      whiteSpace: 'nowrap', 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis' 
                  }}>
                    {upload.filename}
                  </div>
                  <small style={{ 
                      fontSize: '0.75rem',
                      opacity: 0.8,
                      color: selectedUpload === upload.id ? 'rgba(255,255,255,0.8)' : 'var(--text-tertiary)' 
                  }}>
                    {new Date(upload.upload_date).toLocaleDateString()}
                  </small>
                </div>

                <button
                  className="btn-icon-danger"
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteUpload(upload.id)
                  }}
                  title="Delete File"
                  style={{ 
                      background: 'none', 
                      border: 'none', 
                      color: selectedUpload === upload.id ? 'rgba(255,255,255,0.7)' : 'var(--text-tertiary)',
                      cursor: 'pointer',
                      padding: '4px',
                      display: 'flex',
                      alignItems: 'center'
                  }}
                >
                  <span className="material-icons" style={{ fontSize: '18px' }}>delete_outline</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="main-content">
        <div className="main-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
          <div className="header-text">
            <h1 style={{ margin: 0, fontSize: '1.75rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="material-icons" style={{ color: 'var(--color-primary)', fontSize: '28px' }}>account_balance</span>
              Bank Analyzer
            </h1>
            <p style={{ margin: '4px 0 0 40px', color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Financial Intelligence & Categorization
            </p>
          </div>
          
          <div className="user-badge" style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px', 
              padding: '6px 12px', 
              background: 'var(--color-surface)', 
              border: '1px solid var(--border-light)',
              borderRadius: '20px'
          }}>
            <span className="material-icons" style={{ color: 'var(--text-secondary)', fontSize: '20px' }}>account_circle</span>
            <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{user?.username}</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="dashboard-tabs" style={{ display: 'flex', gap: '4px', borderBottom: '1px solid var(--border-light)', marginBottom: '20px' }}>
          <button 
            className={`tab-btn ${activeTab === 'upload' ? 'active' : ''}`} 
            onClick={() => setActiveTab('upload')}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <span className="material-icons" style={{ fontSize: '18px' }}>cloud_upload</span>
            Upload
          </button>
          
          {selectedUpload && (
            <>
              <button 
                className={`tab-btn ${activeTab === 'data' ? 'active' : ''}`} 
                onClick={() => setActiveTab('data')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <span className="material-icons" style={{ fontSize: '18px' }}>table_chart</span>
                Uploaded Data
              </button>
              
              <button 
                className={`tab-btn ${activeTab === 'analysis' ? 'active' : ''}`} 
                onClick={() => setActiveTab('analysis')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <span className="material-icons" style={{ fontSize: '18px' }}>analytics</span>
                Analysis
              </button>
              
              <button 
                className={`tab-btn ${activeTab === 'visuals' ? 'active' : ''}`} 
                onClick={() => setActiveTab('visuals')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <span className="material-icons" style={{ fontSize: '18px' }}>pie_chart</span>
                Visuals
              </button>
            </>
          )}
        </div>

        {/* Tab Content */}
        <div className="tab-content-area" style={{ flex: 1, position: 'relative' }}>
            {activeTab === 'upload' && <UploadPage onSuccess={handleUploadSuccess} />}
            {activeTab === 'data' && selectedUpload && <UploadedDataView uploadId={selectedUpload} />}
            {activeTab === 'analysis' && selectedUpload && <AnalysisView uploadId={selectedUpload} />}
            {activeTab === 'visuals' && selectedUpload && <VisualsViewWrapper uploadId={selectedUpload} />}
        </div>
      </div>
    </div>
  )
}