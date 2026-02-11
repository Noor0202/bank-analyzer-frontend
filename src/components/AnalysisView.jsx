// bank-analyzer-frontend/src/components/AnalysisView.jsx

import React, { useState, useEffect, useRef } from 'react'
import api from '../utils/api'
import ErrorPage from './ErrorPage' // ✅ Import ErrorPage

export default function AnalysisView({ uploadId }) {
  // ... [Keep all your existing state definitions] ...
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null) // Changed to null for ErrorPage check

  // --- Save/load filters UI state ---
  const [savingFilters, setSavingFilters] = useState(false)
  const [savedFiltersUpdatedAt, setSavedFiltersUpdatedAt] = useState(null)
  const loadInProgressRef = useRef(false)

  // --- NEW: Additional Filter States ---
  const [bankFilter, setBankFilter] = useState('')
  const [availableBanks, setAvailableBanks] = useState([])
  const [typeFilter, setTypeFilter] = useState('both')

  // ... existing filter states
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')
  const [showGlobalAnalysis, setShowGlobalAnalysis] = useState(false)

  // Filter States
  const [allTags, setAllTags] = useState([])
  const [selectedTags, setSelectedTags] = useState([])
  const [tagSearchInput, setTagSearchInput] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  // Analysis Results
  const [analysisResults, setAnalysisResults] = useState([])
  const [filteredTransactions, setFilteredTransactions] = useState([])

  // UI States
  const [showDataPanel, setShowDataPanel] = useState(false)
  const [editingDescription, setEditingDescription] = useState(null)
  const [descriptionValues, setDescriptionValues] = useState({})
  const [savingDescription, setSavingDescription] = useState(false)

  // [NEW] State for highlighting tags in sidebar based on status click
  const [highlightedStatus, setHighlightedStatus] = useState(null)

  // Load transactions on mount
  useEffect(() => {
    loadTransactions()
  }, [uploadId])

  // Load saved filters when uploadId changes
  useEffect(() => {
    if (!uploadId) return

    let cancelled = false
    const loadSaved = async () => {
      try {
        loadInProgressRef.current = true
        const res = await api.get(`/api/uploads/load-filters/${uploadId}`)
        if (cancelled) return
        const payload = res.data
        if (payload && payload.filters) {
          const f = payload.filters

          // 1. Restore Tags & Search
          if (Array.isArray(f.tags)) setSelectedTags(f.tags)
          if (typeof f.tagSearchInput === 'string') setTagSearchInput(f.tagSearchInput)

          // 2. Restore Dates
          if (f.startDate) setFromDate(f.startDate)
          if (f.endDate) setToDate(f.endDate)

          // 3. Restore Bank, Type, Amount
          if (f.bankFilter !== undefined) setBankFilter(f.bankFilter)
          if (f.typeFilter !== undefined) setTypeFilter(f.typeFilter)
          if (f.amountMin !== undefined) setAmountMin(f.amountMin)
          if (f.amountMax !== undefined) setAmountMax(f.amountMax)

          // 4. Restore Time Bucket
          if (f.timeBucket !== undefined && typeof setTimeBucket === 'function') {
            setTimeBucket(f.timeBucket)
          }

          setSavedFiltersUpdatedAt(payload.updatedAt || null)
        }
      } catch (err) {
        console.warn('[AnalysisView] Failed to load saved filters (Non-critical):', err.message)
      } finally {
        setTimeout(() => {
          loadInProgressRef.current = false
        }, 350)
      }
    }

    loadSaved()

    return () => {
      cancelled = true
    }
  }, [uploadId])

  const loadTransactions = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await api.get(`/api/uploads/raw-data/${uploadId}`)
      
      if (!response.data || !response.data.transactions) {
        throw new Error("Invalid data structure received from server")
      }

      setTransactions(response.data.transactions)

      const initialDescriptions = {}
      response.data.transactions.forEach(tx => {
        initialDescriptions[tx.id] = tx.user_description || ''
      })
      setDescriptionValues(initialDescriptions)

      const banks = new Set()
      response.data.transactions.forEach(tx => {
        if (tx.bank && tx.bank.trim()) {
          banks.add(tx.bank.trim())
        }
      })
      setAvailableBanks(Array.from(banks).sort())

      const tags = new Set()
      response.data.transactions.forEach(tx => {
        if (tx.tags && tx.tags.trim()) {
          tags.add(tx.tags.trim())
        }
      })
      setAllTags(Array.from(tags).sort())
      setAnalysisResults([])
    } catch (err) {
      console.error('[AnalysisView] Critical Error loading transactions:', err)
      setError({ 
        message: err.response?.data?.error || err.message || 'Failed to load analysis data' 
      })
    } finally {
      setLoading(false)
    }
  }

  // --- Helper Functions ---
  const parseDate = (dateStr) => {
    if (!dateStr) return null
    if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
      const [dd, mm, yyyy] = dateStr.split('-')
      return new Date(Number(yyyy), Number(mm) - 1, Number(dd))
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return new Date(dateStr)
    if (!isNaN(dateStr) && dateStr > 0) return new Date((dateStr - 25569) * 86400 * 1000)
    return null
  }

  const isDateInRange = (txDate) => {
    if (!fromDate && !toDate) return true
    const txDateObj = parseDate(txDate)
    if (!txDateObj) return false
    if (fromDate) {
      const from = new Date(fromDate)
      from.setHours(0, 0, 0, 0)
      if (txDateObj < from) return false
    }
    if (toDate) {
      const to = new Date(toDate)
      to.setHours(23, 59, 59, 999)
      if (txDateObj > to) return false
    }
    return true
  }

  const getFilteredTags = () => {
    if (!tagSearchInput.trim()) return allTags
    const query = tagSearchInput.toLowerCase().trim()
    return allTags.filter(tag => tag.toLowerCase().includes(query))
  }

  const handleToggleTag = (tag) => {
    setSelectedTags(prev => {
      if (prev.includes(tag)) return prev.filter(t => t !== tag)
      else return [...prev, tag]
    })
  }

  const handleClearFilters = () => {
    setSelectedTags([])
    setFromDate('')
    setToDate('')
    setTagSearchInput('')
    setBankFilter('')
    setTypeFilter('both')
    setAmountMin('')
    setAmountMax('')
  }

  const handleSaveFilters = async () => {
    if (!uploadId) return

    try {
      setSavingFilters(true)

      const filtersPayload = {
        tags: selectedTags,
        startDate: fromDate,
        endDate: toDate,
        tagSearchInput,
        bankFilter,
        typeFilter,
        amountMin,
        amountMax,
      }

      await api.post(`/api/uploads/save-filters/${uploadId}`, filtersPayload)
      setSavedFiltersUpdatedAt(new Date().toISOString())
    } catch (err) {
      console.error('[AnalysisView] Failed to save filters:', err)
      // Removed alert() for professional UX, error is logged
    } finally {
      setSavingFilters(false)
    }
  }

  const handleRemoveSelectedTag = (tag) => {
    setSelectedTags(prev => prev.filter(t => t !== tag))
  }

  const handleSaveDescription = async (transactionId, description) => {
    setSavingDescription(true)
    try {
      await api.put(`/api/uploads/update-description/${uploadId}/${transactionId}`, {
        userDescription: description
      })
      setEditingDescription(null)
    } catch (err) {
      console.error('[AnalysisView] Failed to save description:', err)
      // Optional: Add toast notification here
    } finally {
      setSavingDescription(false)
    }
  }

  const formatInactivityDuration = (diffDays) => {
    if (diffDays === 0) return 'Today'
    const years = Math.floor(diffDays / 365)
    const months = Math.floor((diffDays % 365) / 30)
    const days = Math.floor((diffDays % 365) % 30)

    const parts = []
    if (years > 0) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`)
    if (months > 0) parts.push(`${months} ${months === 1 ? 'month' : 'months'}`)
    if (years === 0 && months === 0) {
      parts.push(`${days} ${days === 1 ? 'day' : 'days'}`)
    } else if (parts.length === 0) {
      parts.push('0 days')
    }
    return parts.join(' ')
  }

  const calculateAnalysis = () => {
    const globalFilteredTx = transactions.filter(tx => {
      const matchesDate = isDateInRange(tx.date_original)
      const matchesBank = bankFilter === '' || (tx.bank && tx.bank === bankFilter)

      let matchesType = true
      const debit = parseFloat(tx.debit) || 0
      const credit = parseFloat(tx.credit) || 0
      if (typeFilter === 'credit') matchesType = credit > 0
      else if (typeFilter === 'debit') matchesType = debit > 0

      const txAmount = parseFloat(tx.debit) || parseFloat(tx.credit) || 0
      const matchesMin = amountMin === '' || txAmount >= parseFloat(amountMin)
      const matchesMax = amountMax === '' || txAmount <= parseFloat(amountMax)

      return matchesDate && matchesBank && matchesType && matchesMin && matchesMax
    })

    if (selectedTags.length === 0) {
      setAnalysisResults([])
      setFilteredTransactions(globalFilteredTx)
      return
    }

    const results = selectedTags.map(tag => {
      const tagTransactions = globalFilteredTx.filter(tx =>
        tx.tags && tx.tags.trim() === tag
      )

      let totalGiven = 0
      let totalReceived = 0
      let lastActivityDate = null

      tagTransactions.forEach(tx => {
        totalGiven += parseFloat(tx.debit) || 0
        totalReceived += parseFloat(tx.credit) || 0
        const txDate = parseDate(tx.date_original)
        if (txDate) {
          if (!lastActivityDate || txDate > lastActivityDate) {
            lastActivityDate = txDate
          }
        }
      })

      let agingText = 'No activity'
      let agingColor = '#999'
      let lastDateFormatted = '-'

      if (lastActivityDate) {
        lastDateFormatted = lastActivityDate.toLocaleDateString('en-GB', {
          day: '2-digit', month: 'short', year: 'numeric'
        })
        const today = new Date()
        const oneDay = 24 * 60 * 60 * 1000
        const diffDays = Math.round(Math.abs((today - lastActivityDate) / oneDay))
        const durationStr = formatInactivityDuration(diffDays)
        agingText = `Inactive for: ${durationStr}`

        if (diffDays <= 30) agingColor = '#22c55e'
        else if (diffDays <= 90) agingColor = '#eab308'
        else agingColor = '#ef4444'
      }

      const pendingAmount = totalGiven - totalReceived
      let statusText = ''
      let statusClass = ''

      if (totalGiven > 0 && totalReceived > 0) {
        if (pendingAmount > 0.01) {
          statusText = `I have to receive ₹${Math.abs(pendingAmount).toFixed(2)}`
          statusClass = 'status-receive'
        } else if (pendingAmount < -0.01) {
          statusText = `I have to give ₹${Math.abs(pendingAmount).toFixed(2)}`
          statusClass = 'status-give'
        } else {
          statusText = 'Settled'
          statusClass = 'status-settled'
        }
      } else if (totalGiven > 0 && totalReceived === 0) {
        statusText = `Total Spent: ₹${totalGiven.toFixed(2)}`
        statusClass = 'status-give'
      } else if (totalReceived > 0 && totalGiven === 0) {
        const lowerTag = tag.toLowerCase()
        if (lowerTag.includes('salary') || lowerTag.includes('income')) {
          statusText = `Total Income: ₹${totalReceived.toFixed(2)}`
        } else {
          statusText = `Money Received: ₹${totalReceived.toFixed(2)}`
        }
        statusClass = 'status-receive'
      } else {
        statusText = 'No Activity'
        statusClass = 'status-settled'
      }

      return {
        tag,
        totalGiven: totalGiven.toFixed(2),
        totalReceived: totalReceived.toFixed(2),
        pendingAmount: pendingAmount.toFixed(2),
        statusText,
        statusClass,
        transactionCount: tagTransactions.length,
        transactions: tagTransactions,
        lastDateFormatted,
        agingText,
        agingColor
      }
    })

    setAnalysisResults(results)
    const allTaggedTx = []
    results.forEach(result => {
      allTaggedTx.push(...result.transactions)
    })
    setFilteredTransactions(allTaggedTx)
  }

  const globalStats = React.useMemo(() => {
    if (transactions.length === 0) return null

    let totalDebit = 0
    let totalCredit = 0
    let minAmt = Infinity
    let maxAmt = 0
    let totalTxCount = transactions.length

    let ghostStats = { count: 0, amount: 0 }
    let minDateObj = null
    let maxDateObj = null
    let netExposure = { receive: 0, give: 0 }

    const statusBreakdown = {
      'status-receive': { label: 'To Receive (Net)', count: 0, amount: 0, color: '#16a34a', bg: '#dcfce7' },
      'status-income': { label: 'Total Income', count: 0, amount: 0, color: '#0d9488', bg: '#ccfbf1' },
      'status-give': { label: 'To Give (Net)', count: 0, amount: 0, color: '#dc2626', bg: '#fee2e2' },
      'status-expense': { label: 'Total Spent', count: 0, amount: 0, color: '#ea580c', bg: '#ffedd5' },
      'status-settled': { label: 'Settled', count: 0, amount: 0, color: '#475569', bg: '#f1f5f9' },
      'status-inactive': { label: 'No Activity', count: 0, amount: 0, color: '#94a3b8', bg: '#f8fafc' }
    }

    const tagStatusMap = {}

    transactions.forEach(tx => {
      const d = parseFloat(tx.debit) || 0
      const c = parseFloat(tx.credit) || 0
      const amt = d + c

      if (!tx.tags || !tx.tags.trim()) {
        ghostStats.count++
        ghostStats.amount += amt
      }

      const dateObj = parseDate(tx.date_original)
      if (dateObj) {
        if (!minDateObj || dateObj < minDateObj) minDateObj = dateObj
        if (!maxDateObj || dateObj > maxDateObj) maxDateObj = dateObj
      }

      totalDebit += d
      totalCredit += c
      if (amt > 0 && amt < minAmt) minAmt = amt
      if (amt > maxAmt) maxAmt = amt
    })

    allTags.forEach(tag => {
      const tagTxs = transactions.filter(t => t.tags && t.tags.trim() === tag)

      if (tagTxs.length === 0) {
        tagStatusMap[tag] = 'status-inactive'
        statusBreakdown['status-inactive'].count++
        return
      }

      let tDebit = 0
      let tCredit = 0

      tagTxs.forEach(tx => {
        tDebit += parseFloat(tx.debit) || 0
        tCredit += parseFloat(tx.credit) || 0
      })

      const balance = tDebit - tCredit
      const absBalance = Math.abs(balance)

      let statusKey = ''
      if (tDebit === 0 && tCredit === 0) statusKey = 'status-inactive'
      else if (tDebit > 0 && tCredit === 0) statusKey = 'status-expense'
      else if (tCredit > 0 && tDebit === 0) statusKey = 'status-income'
      else {
        if (balance > 0.01) statusKey = 'status-receive'
        else if (balance < -0.01) statusKey = 'status-give'
        else statusKey = 'status-settled'
      }

      if (statusKey === 'status-receive') netExposure.receive += absBalance
      if (statusKey === 'status-give') netExposure.give += absBalance

      tagStatusMap[tag] = statusKey
      statusBreakdown[statusKey].count++
      statusBreakdown[statusKey].amount += absBalance
    })

    let months = 1
    if (minDateObj && maxDateObj) {
      const timeDiff = Math.abs(maxDateObj - minDateObj)
      const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24))
      months = Math.max(1, daysDiff / 30)
    }
    const burnRate = totalDebit / months
    const savingsRate = totalCredit > 0 ? ((totalCredit - totalDebit) / totalCredit) * 100 : 0

    return {
      balance: { toReceive: totalCredit, toGive: totalDebit, netFlow: totalCredit - totalDebit },
      stats: { count: totalTxCount, avg: totalTxCount > 0 ? (totalDebit + totalCredit) / totalTxCount : 0, min: minAmt === Infinity ? 0 : minAmt, max: maxAmt },
      breakdown: statusBreakdown,
      tagStatusMap,
      ghostStats,
      netExposure,
      health: { burnRate, savingsRate }
    }
  }, [transactions, allTags])

  useEffect(() => {
    calculateAnalysis()
  }, [selectedTags, transactions, fromDate, toDate, bankFilter, typeFilter, amountMin, amountMax])

  const filteredTags = getFilteredTags()

  // ----------------------------------------------------------------------
  // RENDER: Conditional Returns
  // ----------------------------------------------------------------------

  if (loading) {
    return (
      <div className="analysis-container" style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
        <div className="spinner"></div>
        <p style={{ marginLeft: '12px', color: '#64748b' }}>Analyzing transactions...</p>
      </div>
    )
  }

  // ✅ Error Handling: Load ErrorPage if critical failure occurs
  if (error) {
    return (
      <ErrorPage 
        error={error} 
        resetErrorBoundary={() => loadTransactions()} 
      />
    )
  }

  const getActiveFilterList = () => {
    const active = []
    if (fromDate || toDate) active.push('Date Range')
    if (bankFilter) active.push('Bank')
    if (typeFilter !== 'both') active.push('Tx Type')
    if (amountMin || amountMax) active.push('Amount')
    return active
  }
  const activeFilters = getActiveFilterList()

  return (
    <div className="analysis-layout">
      <aside className="analysis-sidebar">
        <div className="sidebar-header">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="material-icons" style={{ fontSize: '20px' }}>filter_alt</span>
              Filters
            </h2>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className="btn btn--sm btn--primary"
                onClick={handleSaveFilters}
                disabled={savingFilters}
                title="Save current filters"
              >
                <span className="material-icons" style={{ fontSize: '16px' }}>save</span>
              </button>
              <button
                className="btn btn--sm btn--secondary"
                onClick={handleClearFilters}
                title="Reset all filters"
              >
                <span className="material-icons" style={{ fontSize: '16px' }}>refresh</span>
              </button>
            </div>
          </div>
          {savingFilters ? (
            <small className="ml-8" style={{ color: '#64748b' }}>Saving filters...</small>
          ) : savedFiltersUpdatedAt ? (
            <small className="ml-8" style={{ color: '#16a34a' }}>
              Filters saved
            </small>
          ) : null}
        </div>

        <div className="filter-section">
          <h3 className="filter-title">Tags</h3>
          <div className="tag-search-box">
            <span className="material-icons input-icon">search</span>
            <input
              type="text"
              placeholder="Search tags..."
              value={tagSearchInput}
              onChange={(e) => setTagSearchInput(e.target.value)}
              className="tag-search-input"
            />
          </div>

          {selectedTags.length > 0 && (
            <div className="selected-tags-container">
              <h4>Selected ({selectedTags.length})</h4>
              <div className="selected-tags-list">
                {selectedTags.map(tag => (
                  <div key={tag} className="selected-tag-chip">
                    <span>{tag}</span>
                    <button
                      className="tag-remove-btn"
                      onClick={() => handleRemoveSelectedTag(tag)}
                      title="Remove tag"
                    >
                      <span className="material-icons" style={{ fontSize: '14px' }}>close</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="available-tags-container">
            <h4>Available Tags ({filteredTags.length})</h4>
            <div className="tags-grid">
              {filteredTags.length > 0 ? (
                filteredTags.map(tag => {
                  const isActive = selectedTags.includes(tag)
                  const tagStatus = globalStats?.tagStatusMap?.[tag]
                  const isHighlighted = highlightedStatus && tagStatus === highlightedStatus

                  const statusColors = {
                    'status-receive': '#16a34a',
                    'status-income': '#0d9488',
                    'status-give': '#dc2626',
                    'status-expense': '#ea580c',
                    'status-settled': '#475569',
                    'status-inactive': '#94a3b8'
                  }

                  let customStyle = {}
                  if (isHighlighted) {
                    const color = statusColors[tagStatus] || '#666'
                    customStyle = {
                      backgroundColor: color,
                      color: 'white',
                      borderColor: color
                    }
                  }

                  return (
                    <button
                      key={tag}
                      className={`tag-button ${isActive ? 'active' : ''}`}
                      onClick={() => handleToggleTag(tag)}
                      style={customStyle}
                    >
                      {tag}
                    </button>
                  )
                })
              ) : (
                <p className="no-results">No tags match your search</p>
              )}
            </div>
          </div>
        </div>

        <div className="filter-section border-top">
          <h3 className="filter-title">Transaction Filters</h3>

          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#666', marginBottom: '4px' }}>
              Bank
            </label>
            <select
              className="form-control"
              value={bankFilter}
              onChange={(e) => setBankFilter(e.target.value)}
              style={{ width: '100%', padding: '6px' }}
            >
              <option value="">All Banks</option>
              {availableBanks.map(bank => (
                <option key={bank} value={bank}>{bank}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#666', marginBottom: '4px' }}>
              Type
            </label>
            <select
              className="form-control"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{ width: '100%', padding: '6px' }}
            >
              <option value="both">Both (Credit & Debit)</option>
              <option value="credit">Credit Only (Income)</option>
              <option value="debit">Debit Only (Expense)</option>
            </select>
          </div>
        </div>

        <div className="form-group" style={{ marginTop: '12px' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', color: '#666', marginBottom: '4px' }}>
            Amount Range
          </label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="number"
              placeholder="Min"
              className="form-control"
              value={amountMin}
              onChange={(e) => setAmountMin(e.target.value)}
              style={{ width: '50%', padding: '6px' }}
            />
            <input
              type="number"
              placeholder="Max"
              className="form-control"
              value={amountMax}
              onChange={(e) => setAmountMax(e.target.value)}
              style={{ width: '50%', padding: '6px' }}
            />
          </div>
        </div>

        <div className="filter-section border-top">
          <h3 className="filter-title">Date Range</h3>
          <div className="date-inputs">
            <div className="date-group">
              <label htmlFor="fromDate">From</label>
              <input
                id="fromDate"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="date-input"
              />
            </div>
            <div className="date-group">
              <label htmlFor="toDate">To</label>
              <input
                id="toDate"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="date-input"
              />
            </div>
          </div>
        </div>

        {selectedTags.length === 0 && (
          <div className="info-box">
            <span className="material-icons info-icon">touch_app</span>
            <p>Select one or more tags to view analysis</p>
          </div>
        )}

        {selectedTags.length > 0 && filteredTransactions.length === 0 && (
          <div className="info-box warning">
            <span className="material-icons warning-icon">search_off</span>
            <p>No data matches selected filters</p>
          </div>
        )}
      </aside>

      <main className="analysis-content">
        {analysisResults.length > 0 && (
          <div className="analysis-cards-section">
            <h2 className="section-title">Analysis Summary</h2>
            <div className="analysis-cards-grid">
              {analysisResults.map((result, idx) => (
                <div key={idx} className="analysis-card">
                  <div className="card-header">
                    <h3 className="card-tag-name">{result.tag}</h3>
                    <span className="card-tx-count">({result.transactionCount} transactions)</span>
                  </div>
                  <div className="card-content">
                    <div className="card-row">
                      <span className="card-label">Total Given:</span>
                      <span className="card-value">₹{parseFloat(result.totalGiven).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="card-row">
                      <span className="card-label">Total Received:</span>
                      <span className="card-value">
                        ₹{parseFloat(result.totalReceived).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div className={`card-row pending ${result.statusClass}`}>
                      <span className="card-label">Status:</span>
                      <span className="card-status">{result.statusText}</span>
                    </div>

                    <div style={{ marginTop: '12px', paddingTop: '8px', borderTop: '1px dashed #eee' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '4px' }}>
                        <span style={{ color: '#666' }}>Last Activity:</span>
                        <span style={{ fontWeight: 500 }}>{result.lastDateFormatted}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                        <span style={{ color: '#666' }}>Time Since:</span>
                        <span style={{
                          fontWeight: 600,
                          color: result.agingColor,
                          background: `${result.agingColor}15`,
                          padding: '2px 6px',
                          borderRadius: '4px'
                        }}>
                          {result.agingText.replace('Inactive for: ', '')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {globalStats && (
          <div className="global-analysis-section" style={{ marginBottom: '24px', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <div
              className="panel-header"
              style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', borderBottom: showGlobalAnalysis ? '1px solid #eee' : 'none' }}
              onClick={() => setShowGlobalAnalysis(!showGlobalAnalysis)}
            >
              <div>
                <h2 style={{ fontSize: '1.1rem', margin: 0, color: '#1e293b' }}>Entire Analysis (Global View)</h2>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                  Account-level insights across {globalStats.stats.count} transactions
                </p>
              </div>
              <button className="btn-toggle-panel" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span className="material-icons">{showGlobalAnalysis ? 'expand_less' : 'expand_more'}</span>
                {showGlobalAnalysis ? 'Hide Analysis' : 'Show Analysis'}
              </button>
            </div>

            {showGlobalAnalysis && (
              <div className="panel-content" style={{ padding: '24px', background: '#fff' }}>

                {/* --- ALERTS ROW: Filter Context + Ghost Money --- */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '24px' }}>
                  {activeFilters.length > 0 && (
                    <div style={{ padding: '16px', background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: '8px', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span className="material-icons" style={{ color: '#d97706' }}>filter_list</span>
                      <div>
                        <div style={{ fontWeight: 600, color: '#92400e', marginBottom: '4px' }}>Active Filters Detected</div>
                        <div style={{ fontSize: '0.85rem', color: '#b45309' }}>Global metrics use raw data, but you are viewing filtered: <strong>{activeFilters.join(', ')}</strong>.</div>
                      </div>
                    </div>
                  )}

                  {/* Ghost Money Widget */}
                  {globalStats.ghostStats.count > 0 && (
                    <div style={{ padding: '16px', background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span className="material-icons" style={{ color: '#ef4444', fontSize: '28px' }}>help_outline</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, color: '#991b1b', fontSize: '0.95rem' }}>Untagged "Ghost" Money</div>
                        <div style={{ fontSize: '0.85rem', color: '#b91c1c' }}>
                          <strong>{globalStats.ghostStats.count} txs</strong> (₹{globalStats.ghostStats.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}) need tags.
                        </div>
                      </div>
                      <button
                        style={{ background: '#fff', border: '1px solid #fca5a5', color: '#ef4444', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer', fontSize: '0.75rem' }}
                        onClick={() => { setShowDataPanel(true); document.querySelector('.data-panel')?.scrollIntoView({ behavior: 'smooth' }); }}
                      >
                        Review
                      </button>
                    </div>
                  )}
                </div>

                {/* --- FINANCIAL HEALTH & EXPOSURE ROW --- */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', marginBottom: '24px' }}>
                  {/* Net Exposure */}
                  <div className="stat-group">
                    <h4 style={{ fontSize: '0.8rem', textTransform: 'uppercase', color: '#64748b', marginBottom: '12px', fontWeight: 700 }}>Net Exposure</h4>
                    <div style={{ display: 'flex', gap: '12px' }}>
                      <div style={{ flex: 1, padding: '12px', borderRadius: '8px', background: '#f0fdf4', border: '1px solid #dcfce7' }}>
                        <div style={{ fontSize: '0.75rem', color: '#166534', marginBottom: '2px' }}>You Will Receive</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#15803d' }}>₹{globalStats.netExposure.receive.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
                      </div>
                      <div style={{ flex: 1, padding: '12px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fee2e2' }}>
                        <div style={{ fontSize: '0.75rem', color: '#991b1b', marginBottom: '2px' }}>You Owe</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#b91c1c' }}>₹{globalStats.netExposure.give.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
                      </div>
                    </div>
                  </div>

                  {/* Burn & Savings */}
                  <div className="stat-group">
                    <h4 style={{ fontSize: '0.8rem', textTransform: 'uppercase', color: '#64748b', marginBottom: '12px', fontWeight: 700 }}>Monthly Health</h4>
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center', height: '68px', padding: '0 8px' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Burn Rate</div>
                        <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#334155' }}>₹{Math.round(globalStats.health.burnRate).toLocaleString('en-IN')}</div>
                      </div>
                      <div style={{ width: '1px', height: '40px', background: '#cbd5e1' }}></div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Savings Rate</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <div style={{ fontSize: '1.2rem', fontWeight: 700, color: globalStats.health.savingsRate > 20 ? '#16a34a' : globalStats.health.savingsRate > 0 ? '#eab308' : '#dc2626' }}>
                            {globalStats.health.savingsRate.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="stat-group" style={{ marginBottom: '24px' }}>
                  <h4 style={{ fontSize: '0.8rem', textTransform: 'uppercase', color: '#64748b', marginBottom: '12px', fontWeight: 700 }}>Detailed Breakdown</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
                    {Object.entries(globalStats.breakdown).map(([key, data]) => {
                      const isSelected = highlightedStatus === key
                      return (
                        <div
                          key={key}
                          onClick={() => setHighlightedStatus(isSelected ? null : key)}
                          style={{
                            padding: '12px',
                            borderRadius: '8px',
                            border: isSelected ? `2px solid ${data.color}` : '1px solid #e2e8f0',
                            background: isSelected ? data.bg : '#fff',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            boxShadow: isSelected ? '0 4px 6px -1px rgba(0, 0, 0, 0.1)' : 'none',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                            <span style={{ fontWeight: 600, color: data.color, fontSize: '0.8rem' }}>{data.label}</span>
                            {isSelected && <span className="material-icons" style={{ fontSize: '16px', color: data.color }}>check_circle</span>}
                          </div>
                          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b' }}>{data.count}</div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {filteredTransactions.length > 0 && (
          <div className="data-panel-section">
            <div className="panel-header">
              <h2 className="section-title">Transactions ({filteredTransactions.length})</h2>
              <button
                className={`btn-toggle-panel ${showDataPanel ? 'active' : ''}`}
                onClick={() => setShowDataPanel(!showDataPanel)}
                title={showDataPanel ? 'Hide table' : 'Show table'}
                style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <span className="material-icons">{showDataPanel ? 'expand_less' : 'expand_more'}</span>
                {showDataPanel ? 'Hide' : 'Show'} Data
              </button>
            </div>

            {showDataPanel && (
              <div className="data-panel">
                <div className="table-wrapper">
                  <table className="transactions-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Bank</th>
                        <th>Date</th>
                        <th>Particulars</th>
                        <th>Tag</th>
                        <th>Debit</th>
                        <th>Credit</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTransactions.map((tx, idx) => (
                        <tr key={tx.id}>
                          <td className="col-id">{idx + 1}</td>
                          <td className="col-bank">{tx.bank}</td>
                          <td className="col-date">{tx.date_original}</td>
                          <td className="col-particulars">{tx.particulars}</td>
                          <td className="col-tag">{tx.tags || '-'}</td>
                          <td className="col-debit">
                            {tx.debit ? `₹${parseFloat(tx.debit).toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '-'}
                          </td>
                          <td className="col-credit">
                            {tx.credit ? `₹${parseFloat(tx.credit).toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '-'}
                          </td>
                          <td className="col-description">
                            {editingDescription === tx.id ? (
                              <div className="description-edit-box">
                                <textarea
                                  value={descriptionValues[tx.id] || ''}
                                  onChange={(e) =>
                                    setDescriptionValues(prev => ({
                                      ...prev,
                                      [tx.id]: e.target.value
                                    }))
                                  }
                                  className="description-textarea"
                                  placeholder="Add description..."
                                />
                                <div className="description-actions">
                                  <button
                                    className="btn-save-desc"
                                    onClick={() => handleSaveDescription(tx.id, descriptionValues[tx.id])}
                                    disabled={savingDescription}
                                  >
                                    <span className="material-icons" style={{ fontSize: '14px' }}>check</span>
                                  </button>
                                  <button
                                    className="btn-cancel-desc"
                                    onClick={() => setEditingDescription(null)}
                                    disabled={savingDescription}
                                  >
                                    <span className="material-icons" style={{ fontSize: '14px' }}>close</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div
                                className="description-display"
                                onClick={() => setEditingDescription(tx.id)}
                                title="Click to edit"
                              >
                                {descriptionValues[tx.id] ? (
                                  <span>{descriptionValues[tx.id]}</span>
                                ) : (
                                  <span className="placeholder">Click to add...</span>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}