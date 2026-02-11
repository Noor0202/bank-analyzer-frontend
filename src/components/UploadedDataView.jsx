// bank-analyzer-frontend\src\components\UploadedDataView.jsx

import React, { useState, useEffect } from 'react'
import api from '../utils/api'

export default function UploadedDataView({ uploadId }) {
    const [transactions, setTransactions] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [editingCell, setEditingCell] = useState(null)
    const [editValue, setEditValue] = useState('')
    const [hasTagsColumn, setHasTagsColumn] = useState(false)
    const [saving, setSaving] = useState(false)
    const [bulkEditMode, setBulkEditMode] = useState(false)
    const [deleteMode, setDeleteMode] = useState(false)
    const [selectedTag, setSelectedTag] = useState('')
    const [newBulkTag, setNewBulkTag] = useState('')
    const [sortConfig, setSortConfig] = useState({ key: 'date_original', direction: 'asc' })

    const [deleteCriteria, setDeleteCriteria] = useState({
        rowId: '',
        bank: '',
        date: '',
        tag: '',
        debit: '',
        credit: '',
        balance: ''
    })
    const [deleting, setDeleting] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')

    useEffect(() => {
        loadUploadedData()
    }, [uploadId])

    const loadUploadedData = async () => {
        setLoading(true)
        try {
            const response = await api.get(`/api/uploads/raw-data/${uploadId}`)
            setTransactions(response.data.transactions)
            setHasTagsColumn(response.data.hasTagsColumn)
        } catch (err) {
            setError('Failed to load uploaded data')
        } finally {
            setLoading(false)
        }
    }

    // Get unique tags for bulk edit dropdown
    const getUniqueTags = () => {
        const tags = new Set()
        transactions.forEach(tx => {
            if (tx.tags) tags.add(tx.tags)
        })
        return Array.from(tags).sort()
    }


    const filterTransactions = (transactions) => {
        if (!searchQuery.trim()) return transactions

        const query = searchQuery.toLowerCase().trim()

        return transactions.filter(tx => {
            // Check ALL columns for prefix match (first 3+ chars)
            const values = [
                tx.id?.toString(),
                tx.bank,
                tx.date_original,
                tx.date_normalized,
                tx.particulars,
                tx.tags,
                tx.debit?.toString(),
                tx.credit?.toString(),
                tx.balance?.toString()
            ]

            return values.some(value => {
                if (!value) return false
                return value.toString().toLowerCase().startsWith(query)
            })
        })
    }


    const handleTagEdit = (transactionId, currentTags) => {
        setEditingCell(transactionId)
        setEditValue(currentTags || '')
    }

    const handleSaveTag = async (transactionId, oldTag) => {
        if (editValue.trim() === oldTag) {
            setEditingCell(null)
            return
        }

        setSaving(true)
        try {
            const response = await api.post(`/api/uploads/update-tags/${uploadId}`, {
                transactionId,
                oldTag: oldTag || '',
                newTag: editValue.trim()
            })

            setTransactions(response.data.transactions)
            setEditingCell(null)
            setEditValue('')
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to update tags')
        } finally {
            setSaving(false)
        }
    }

    const handleBulkTagUpdate = async () => {
        if (!selectedTag || !newBulkTag.trim()) {
            setError('Please select a tag and enter new value')
            return
        }

        setSaving(true)
        try {
            const response = await api.post(`/api/uploads/update-tags/${uploadId}`, {
                transactionId: null, // null means bulk update
                oldTag: selectedTag,
                newTag: newBulkTag.trim()
            })

            setTransactions(response.data.transactions)
            setSelectedTag('')
            setNewBulkTag('')
            setBulkEditMode(false)

            // Show success message
            const successMsg = document.createElement('div')
            successMsg.className = 'save-success-toast'
            successMsg.textContent = `Updated all "${selectedTag}" tags!`
            document.body.appendChild(successMsg)
            setTimeout(() => successMsg.remove(), 3000)
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to update tags')
        } finally {
            setSaving(false)
        }
    }

    const handleExportUpdatedData = async () => {
        try {
            const response = await api.post(
                `/api/uploads/export-updated/${uploadId}`,
                {},
                { responseType: 'blob' }
            )

            const url = window.URL.createObjectURL(new Blob([response.data]))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', `Updated_Data_${Date.now()}.xlsx`)
            document.body.appendChild(link)
            link.click()
            window.URL.revokeObjectURL(url)
            document.body.removeChild(link)
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to export data')
        }
    }

    const handleSaveData = async () => {
        setSaving(true)
        try {
            const response = await api.post(`/api/uploads/save-tags/${uploadId}`, {})
            setError('')
            const successMsg = document.createElement('div')
            successMsg.className = 'save-success-toast'
            successMsg.textContent = 'All updates saved successfully!'
            document.body.appendChild(successMsg)
            setTimeout(() => successMsg.remove(), 3000)
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to save')
        } finally {
            setSaving(false)
        }
    }

    const handleDeleteByCriteria = async () => {
        const payload = {}

        // Row ID – send as number
        if (deleteCriteria.rowId && deleteCriteria.rowId.trim()) {
            payload.rowId = parseInt(deleteCriteria.rowId.trim(), 10)
        }

        // Bank
        if (deleteCriteria.bank && deleteCriteria.bank.trim()) {
            payload.bank = deleteCriteria.bank.trim()
        }

        // Date – send as raw string (you are entering same as shown)
        if (deleteCriteria.date && deleteCriteria.date.trim()) {
            payload.date = deleteCriteria.date.trim()
        }

        // Tag
        if (deleteCriteria.tag && deleteCriteria.tag.trim()) {
            payload.tag = deleteCriteria.tag.trim()
        }

        // Numbers
        if (deleteCriteria.debit && String(deleteCriteria.debit).trim()) {
            payload.debit = parseFloat(deleteCriteria.debit)
        }
        if (deleteCriteria.credit && String(deleteCriteria.credit).trim()) {
            payload.credit = parseFloat(deleteCriteria.credit)
        }
        if (deleteCriteria.balance && String(deleteCriteria.balance).trim()) {
            payload.balance = parseFloat(deleteCriteria.balance)
        }

        if (Object.keys(payload).length === 0) {
            setError('Enter at least one field')
            return
        }

        const confirmMsg = Object.entries(payload)
            .map(([key, val]) => `${key}: ${val}`)
            .join(' | ')

        if (!window.confirm(`Delete all rows matching:\n${confirmMsg}\n\nThis CANNOT be undone!`)) {
            return
        }

        setDeleting(true)
        setError('')

        try {
            const response = await api.post(
                `/api/uploads/delete-transactions/${uploadId}`,
                payload
            )

            setTransactions(response.data.transactions)

            // reset only if success
            setDeleteCriteria({
                rowId: '',
                bank: '',
                date: '',
                tag: '',
                debit: '',
                credit: '',
                balance: ''
            })

            const toast = document.createElement('div')
            toast.className = 'save-success-toast'
            toast.style.zIndex = '10000'
            toast.textContent = `Deleted ${response.data.deletedCount} row(s)`
            document.body.appendChild(toast)
            setTimeout(() => {
                if (toast.parentNode) toast.remove()
            }, 3000)
        } catch (err) {
            console.error('Delete error:', err)
            setError(err.response?.data?.error || 'Delete failed')
        } finally {
            setDeleting(false)
        }
    }

    const formatDateForDisplay = (dateStr) => {
        if (!dateStr) return '-'

        if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
            return dateStr
        }

        if (!isNaN(dateStr) && dateStr > 0) {
            const excelDate = new Date((dateStr - 25569) * 86400 * 1000)
            const day = String(excelDate.getDate()).padStart(2, '0')
            const month = String(excelDate.getMonth() + 1).padStart(2, '0')
            const year = excelDate.getFullYear()
            return `${day}-${month}-${year}`
        }

        if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr)) {
            const parts = dateStr.split('/')
            const day = String(parts[0]).padStart(2, '0')
            const month = String(parts[1]).padStart(2, '0')
            const year = parts[2]
            return `${day}-${month}-${year}`
        }

        return dateStr
    }


    const getSortedTransactions = () => {
        let filteredTransactions = transactions
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase().trim()
            filteredTransactions = transactions.filter(tx => {
                const values = [
                    tx.id?.toString(),
                    tx.bank || '',
                    tx.date_original || '',
                    tx.date_normalized || '',
                    tx.particulars || '',
                    tx.tags || '',
                    tx.debit?.toString() || '',
                    tx.credit?.toString() || '',
                    tx.balance?.toString() || ''
                ]
                return values.some(value => value.toLowerCase().startsWith(query))
            })
        }

        if (!sortConfig.key) return filteredTransactions

        const sorted = [...filteredTransactions]

        const parseDDMMYYYY = (value) => {
            if (!value) return null

            // Already DD-MM-YYYY
            if (/^\d{2}-\d{2}-\d{4}$/.test(value)) {
                const [dd, mm, yyyy] = value.split('-')
                return new Date(Number(yyyy), Number(mm) - 1, Number(dd))
            }

            // YYYY-MM-DD
            if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                const [yyyy, mm, dd] = value.split('-')
                return new Date(Number(yyyy), Number(mm) - 1, Number(dd))
            }

            // Excel numeric date
            if (!isNaN(value)) {
                const num = Number(value)
                if (num > 0) {
                    return new Date((num - 25569) * 86400 * 1000)
                }
            }

            return null
        }

        sorted.sort((a, b) => {
            let aVal = a[sortConfig.key]
            let bVal = b[sortConfig.key]

            if (aVal === null || aVal === undefined) aVal = ''
            if (bVal === null || bVal === undefined) bVal = ''

            // Date sorting
            if (sortConfig.key === 'date_original' || sortConfig.key === 'date_normalized') {
                const aDate = parseDDMMYYYY(a.date_original || a.date_normalized || '')
                const bDate = parseDDMMYYYY(b.date_original || b.date_normalized || '')

                const aTime = aDate ? aDate.getTime() : 0
                const bTime = bDate ? bDate.getTime() : 0

                if (aTime < bTime) return sortConfig.direction === 'asc' ? -1 : 1
                if (aTime > bTime) return sortConfig.direction === 'asc' ? 1 : -1
                return 0
            }

            // Numeric fields
            if (['debit', 'credit', 'balance'].includes(sortConfig.key)) {
                const aNum = parseFloat(aVal) || 0
                const bNum = parseFloat(bVal) || 0
                if (aNum < bNum) return sortConfig.direction === 'asc' ? -1 : 1
                if (aNum > bNum) return sortConfig.direction === 'asc' ? 1 : -1
                return 0
            }

            // String fields
            const aStr = String(aVal).toLowerCase()
            const bStr = String(bVal).toLowerCase()
            if (aStr < bStr) return sortConfig.direction === 'asc' ? -1 : 1
            if (aStr > bStr) return sortConfig.direction === 'asc' ? 1 : -1
            return 0
        })

        return sorted
    }


    const handleSort = (key) => {
        setSortConfig((prev) => {
            if (prev.key === key) {
                // Toggle direction
                return {
                    key,
                    direction: prev.direction === 'asc' ? 'desc' : 'asc'
                }
            }
            return { key, direction: 'asc' }
        })
    }

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return '↕'
        return sortConfig.direction === 'asc' ? '↑' : '↓'
    }


    if (loading) {
        return <div className="data-view-container">Loading uploaded data...</div>
    }

    if (error) {
        return <div className="data-view-error">{error}</div>
    }

    const uniqueTags = getUniqueTags()

    return (
        <div className="data-view-container">
            <div className="data-view-header">
                <div>
                    <h2>Uploaded Data</h2>
                    {!hasTagsColumn && (
                        <p className="tags-auto-generated-notice">
                            Tags auto-generated from Particulars column
                        </p>
                    )}
                </div>
                <div className="header-buttons">
                    <button
                        className="btn btn--success"
                        onClick={handleSaveData}
                        disabled={saving}
                    >
                        Save Updates
                    </button>
                    <button
                        className="btn btn--primary"
                        onClick={handleExportUpdatedData}
                        disabled={saving}
                    >
                        Download Excel
                    </button>
                </div>
            </div>

            {bulkEditMode && (
                <div className="bulk-edit-panel">

                    <h3>Bulk Update Tags</h3>

                    <div className="bulk-edit-controls">
                        <div className="form-group">
                            <label className="form-label">Select Tag to Replace:</label>
                            <select
                                className="form-control"
                                value={selectedTag}
                                onChange={(e) => setSelectedTag(e.target.value)}
                            >
                                <option value="">-- Choose a tag --</option>
                                {uniqueTags.map(tag => (
                                    <option key={tag} value={tag}>{tag}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label className="form-label">New Tag Name:</label>
                            <input
                                type="text"
                                className="form-control"
                                placeholder="Enter new tag name"
                                value={newBulkTag}
                                onChange={(e) => setNewBulkTag(e.target.value)}
                            />
                        </div>

                        <div className="bulk-edit-actions">
                            <button
                                className="btn btn--success"
                                onClick={handleBulkTagUpdate}
                                disabled={saving || !selectedTag || !newBulkTag.trim()}
                            >
                                ✓ Apply Bulk Update
                            </button>
                            <button
                                className="btn btn--outline"
                                onClick={() => {
                                    setBulkEditMode(false)
                                    setSelectedTag('')
                                    setNewBulkTag('')
                                }}
                                disabled={saving}
                            >
                                ✕ Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="data-view-footer">
                <p>Total Records: <strong>{transactions.length}</strong></p>
                <p className="edit-hint">Double-click Tags to edit individual row | Use Bulk Update for multiple rows</p>
            </div>
            <div className="data-view-tools">
                <button
                    className="btn btn--outline btn--sm"
                    onClick={() => {
                        setBulkEditMode(!bulkEditMode)
                        if (!bulkEditMode) setDeleteMode(false)
                    }}
                >
                    {bulkEditMode ? '✕ Close Bulk Edit' : 'Bulk Update Tags'}
                </button>

                <button
                    className="btn btn--outline btn--sm"
                    onClick={() => {
                        setDeleteMode(!deleteMode)
                        if (!deleteMode) setBulkEditMode(false)
                    }}
                >
                    {deleteMode ? '✕ Close Delete' : 'Delete Transactions'}
                </button>
            </div>
            <div className="search-panel">
                <div className="form-group full-width">
                    <label className="form-label">Search All Columns (prefix match)</label>
                    <input
                        type="text"
                        className="form-control search-input"
                        placeholder="Type first 3 letters of Bank/Date/Particulars/Tag/Amount..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                        <small className="search-count">
                            Showing {filterTransactions(transactions).length} of {transactions.length} rows
                        </small>
                    )}
                </div>
            </div>


            {deleteMode && (
                <div className="delete-panel">
                    <h3>Delete Transactions</h3>
                    <p className="delete-hint">
                        You can delete by single row number (ID) or by Bank / Date / Tag / Amount.
                        If you fill Date, all rows with that Date will be removed. Same for Tag, Bank, Debit, Credit, Balance.
                    </p>
                    <div className="delete-grid">
                        <div className="form-group">
                            <label className="form-label">Row ID (single row)</label>
                            <input
                                type="number"
                                className="form-control"
                                value={deleteCriteria.rowId}
                                onChange={(e) =>
                                    setDeleteCriteria({ ...deleteCriteria, rowId: e.target.value })
                                }
                                placeholder="Transaction ID"
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Bank</label>
                            <input
                                type="text"
                                className="form-control"
                                value={deleteCriteria.bank}
                                onChange={(e) =>
                                    setDeleteCriteria({ ...deleteCriteria, bank: e.target.value })
                                }
                                placeholder="Exact bank name"
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Date</label>
                            <input
                                type="date"
                                className="form-control"
                                value={deleteCriteria.date}
                                onChange={(e) => setDeleteCriteria({ ...deleteCriteria, date: e.target.value })}
                                placeholder="Select date"
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Tag</label>
                            <input
                                type="text"
                                className="form-control"
                                value={deleteCriteria.tag}
                                onChange={(e) =>
                                    setDeleteCriteria({ ...deleteCriteria, tag: e.target.value })
                                }
                                placeholder="Tag contains..."
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Debit</label>
                            <input
                                type="number"
                                className="form-control"
                                value={deleteCriteria.debit}
                                onChange={(e) =>
                                    setDeleteCriteria({ ...deleteCriteria, debit: e.target.value })
                                }
                                placeholder="Exact amount"
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Credit</label>
                            <input
                                type="number"
                                className="form-control"
                                value={deleteCriteria.credit}
                                onChange={(e) =>
                                    setDeleteCriteria({ ...deleteCriteria, credit: e.target.value })
                                }
                                placeholder="Exact amount"
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Balance</label>
                            <input
                                type="number"
                                className="form-control"
                                value={deleteCriteria.balance}
                                onChange={(e) =>
                                    setDeleteCriteria({ ...deleteCriteria, balance: e.target.value })
                                }
                                placeholder="Exact balance"
                            />
                        </div>
                    </div>
                    <div className="delete-actions">
                        <button
                            className="btn btn--danger"
                            onClick={handleDeleteByCriteria}
                            disabled={deleting}
                        >
                            Delete Matching Rows
                        </button>
                        <button
                            className="btn btn--outline btn--sm"
                            onClick={() =>
                                setDeleteCriteria({
                                    rowId: '',
                                    bank: '',
                                    date: '',
                                    tag: '',
                                    debit: '',
                                    credit: '',
                                    balance: ''
                                })
                            }
                            disabled={deleting}
                        >
                            Clear
                        </button>
                    </div>
                </div>
            )}


            <div className="data-view-scroll">
                <table className="data-view-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th onClick={() => handleSort('bank')} className="sortable-header">
                                Bank <span className="sort-icon">{getSortIcon('bank')}</span>
                            </th>
                            <th onClick={() => handleSort('date_original')} className="sortable-header">
                                Date <span className="sort-icon">{getSortIcon('date_original')}</span>
                            </th>
                            <th onClick={() => handleSort('particulars')} className="sortable-header">
                                Particulars <span className="sort-icon">{getSortIcon('particulars')}</span>
                            </th>
                            <th onClick={() => handleSort('tags')} className="sortable-header">
                                Tags {!hasTagsColumn && <span className="auto-badge">Auto-Generated</span>}
                                <span className="sort-icon">{getSortIcon('tags')}</span>
                            </th>
                            <th onClick={() => handleSort('debit')} className="sortable-header">
                                Debit <span className="sort-icon">{getSortIcon('debit')}</span>
                            </th>
                            <th onClick={() => handleSort('credit')} className="sortable-header">
                                Credit <span className="sort-icon">{getSortIcon('credit')}</span>
                            </th>
                            <th onClick={() => handleSort('balance')} className="sortable-header">
                                Balance <span className="sort-icon">{getSortIcon('balance')}</span>
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {getSortedTransactions().map((tx, idx) => (
                            <tr key={tx.id}>
                                <td className="row-num">{idx + 1}</td>
                                <td>{tx.bank}</td>
                                <td>{formatDateForDisplay(tx.date_original)}</td>
                                <td className="particulars-cell">{tx.particulars}</td>
                                <td
                                    className="tags-cell"
                                    onDoubleClick={() => handleTagEdit(tx.id, tx.tags)}
                                >
                                    {editingCell === tx.id ? (
                                        <input
                                            type="text"
                                            className="edit-input"
                                            value={editValue}
                                            onChange={(e) => setEditValue(e.target.value)}
                                            onBlur={() => handleSaveTag(tx.id, tx.tags)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    handleSaveTag(tx.id, tx.tags)
                                                } else if (e.key === 'Escape') {
                                                    setEditingCell(null)
                                                }
                                            }}
                                            disabled={saving}
                                            autoFocus
                                        />
                                    ) : (
                                        <span className="tag-display">
                                            {tx.tags || <span className="placeholder">No tag</span>}
                                        </span>
                                    )}
                                </td>
                                <td className="number-cell">
                                    {tx.debit ? `₹${parseFloat(tx.debit).toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '-'}
                                </td>
                                <td className="number-cell">
                                    {tx.credit ? `₹${parseFloat(tx.credit).toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '-'}
                                </td>
                                <td className="number-cell">
                                    ₹{parseFloat(tx.balance).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

        </div>
    )
}
