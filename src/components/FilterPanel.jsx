// bank-analyzer-frontend\src\components\FilterPanel.jsx
import React, { useState, useEffect, useRef } from 'react'
import api from '../utils/api'

export default function FilterPanel({ uploadId, onFilterChange, tags = [] }) {
  const [selectedTags, setSelectedTags] = useState([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [timePeriod, setTimePeriod] = useState('custom')
  const [bankFilter, setBankFilter] = useState('')
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')
  const [tagSearch, setTagSearch] = useState('')
  const [filtersExpanded, setFiltersExpanded] = useState(true)
  const [focusedTagIndex, setFocusedTagIndex] = useState(-1)
  const [localError, setLocalError] = useState(null)

  // Initialize default date range
  useEffect(() => {
    try {
      const today = new Date()
      const oneYearAgo = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate())
      setStartDate(oneYearAgo.toISOString().split('T')[0])
      setEndDate(today.toISOString().split('T')[0])
    } catch (err) {
      console.error('[FilterPanel] Date initialization error:', err)
    }
  }, [])

  const handleTagToggle = (tag) => {
    const newTags = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag]
    setSelectedTags(newTags)
  }

  const handleApplyFilters = () => {
    try {
      setLocalError(null)
      onFilterChange({
        tags: selectedTags.length > 0 ? selectedTags : tags,
        startDate,
        endDate,
        timePeriod,
        bankFilter,
        amountMin: amountMin ? parseFloat(amountMin) : 0,
        amountMax: amountMax ? parseFloat(amountMax) : Infinity
      })
      console.log('[FilterPanel] Filters applied successfully')
    } catch (err) {
      console.error('[FilterPanel] Filter application error:', err)
      setLocalError('Failed to apply filters. Please check amount values.')
    }
  }

  const handleReset = () => {
    setSelectedTags([])
    setBankFilter('')
    setAmountMin('')
    setAmountMax('')
    setTagSearch('')
    const today = new Date()
    const oneYearAgo = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate())
    setStartDate(oneYearAgo.toISOString().split('T')[0])
    setEndDate(today.toISOString().split('T')[0])
    console.log('[FilterPanel] Filters reset to default')
  }

  const getFilteredTags = () => {
    if (!tagSearch.trim()) {
      return [...new Set(tags)].sort((a, b) => a.localeCompare(b))
    }
    const query = tagSearch.toLowerCase().trim()
    return [...new Set(tags)]
      .filter(tag => tag.toLowerCase().includes(query)) // Changed to includes for better UX
      .sort((a, b) => a.localeCompare(b))
  }

  const handleTagSearchKeyDown = (e) => {
    const filteredTags = getFilteredTags()
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setFocusedTagIndex(prev => prev < filteredTags.length - 1 ? prev + 1 : 0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setFocusedTagIndex(prev => prev > 0 ? prev - 1 : filteredTags.length - 1)
    } else if (e.key === 'Enter' && focusedTagIndex >= 0) {
      e.preventDefault()
      handleTagToggle(filteredTags[focusedTagIndex])
    } else if (e.key === 'Escape') {
      setTagSearch('')
      setFocusedTagIndex(-1)
    }
  }

  // Auto-apply filters on change with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      handleApplyFilters()
    }, 400) 

    return () => clearTimeout(timer)
  }, [selectedTags, startDate, endDate, amountMin, amountMax, bankFilter])

  return (
    <div className="filter-panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
        <span className="material-icons" style={{ color: 'var(--color-primary)' }}>filter_list</span>
        <h3 style={{ margin: 0, flex: 1, fontSize: '1.1rem' }}>Parameters</h3>
        <button 
          className="btn btn-secondary btn-sm" 
          onClick={handleReset}
          style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
        >
          <span className="material-icons" style={{ fontSize: '16px' }}>restart_alt</span>
          Reset
        </button>
      </div>

      {localError && (
        <div className="alert alert-error" style={{ marginBottom: '1rem', padding: '8px 12px', fontSize: '0.85rem' }}>
          <span className="material-icons" style={{ fontSize: '16px' }}>error</span>
          {localError}
        </div>
      )}

      <div className="filter-section">
        <div
          className="filter-title clickable"
          onClick={() => setFiltersExpanded(!filtersExpanded)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="material-icons" style={{ fontSize: '18px' }}>label</span>
            Tags <small style={{ opacity: 0.7 }}>({tags.length})</small>
          </span>
          <span className="material-icons" style={{ 
            transition: 'transform 0.2s', 
            transform: filtersExpanded ? 'rotate(0deg)' : 'rotate(-90deg)' 
          }}>
            expand_more
          </span>
        </div>

        {filtersExpanded && (
          <div className="all-filters-scroll">
            <div className="tag-search-group" style={{ position: 'relative' }}>
              <span className="material-icons" style={{ 
                position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', 
                fontSize: '18px', color: 'var(--text-tertiary)' 
              }}>
                search
              </span>
              <input
                type="text"
                className="tag-search-input"
                placeholder="Search categories..."
                style={{ paddingLeft: '35px' }}
                value={tagSearch}
                onChange={(e) => {
                  setTagSearch(e.target.value)
                  setFocusedTagIndex(-1)
                }}
                onKeyDown={handleTagSearchKeyDown}
              />
            </div>

            <div className="tags-scroll">
              {getFilteredTags().map((tag, index) => (
                <div
                  key={tag}
                  className={`tag-chip ${selectedTags.includes(tag) ? 'tag-chip-selected' : ''
                    } ${index === focusedTagIndex ? 'tag-chip-focused' : ''}`}
                  onClick={() => handleTagToggle(tag)}
                  onMouseEnter={() => setFocusedTagIndex(index)}
                >
                  <span className="tag-label">{tag}</span>
                </div>
              ))}
            </div>

            {/* Date Selection */}
            <div className="compact-row" style={{ marginTop: '1.5rem' }}>
              <label className="compact-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className="material-icons" style={{ fontSize: '16px' }}>calendar_today</span>
                Date Range
              </label>
              <div className="compact-input-group">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="compact-input"
                />
                <span className="material-icons" style={{ fontSize: '18px', color: 'var(--text-tertiary)' }}>east</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="compact-input"
                />
              </div>
            </div>

            {/* Amount Selection */}
            <div className="compact-row">
              <label className="compact-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className="material-icons" style={{ fontSize: '16px' }}>payments</span>
                Value Range
              </label>
              <div className="compact-input-group">
                <input
                  type="number"
                  value={amountMin}
                  onChange={(e) => setAmountMin(e.target.value)}
                  placeholder="Min"
                  className="compact-input small"
                  min="0"
                />
                <span style={{ color: 'var(--text-tertiary)' }}>—</span>
                <input
                  type="number"
                  value={amountMax}
                  onChange={(e) => setAmountMax(e.target.value)}
                  placeholder="Max"
                  className="compact-input small"
                  min="0"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}