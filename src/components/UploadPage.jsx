import React, { useState, useEffect, useRef } from 'react'
import api from '../utils/api'

// --- 1. MAPPING UI ---
const MappingUI = ({ headers, initialMapping, onConfirm, onCancel }) => {
    const [map, setMap] = useState(initialMapping || { date: '', particulars: '', debit: '', credit: '', balance: '' });
    const fields = [
        { key: 'date', label: 'Date (Required)', required: true },
        { key: 'particulars', label: 'Particulars', required: true },
        { key: 'debit', label: 'Debit', required: false },
        { key: 'credit', label: 'Credit', required: false },
        { key: 'balance', label: 'Balance', required: false }
    ];

    return (
        <div className="card" style={{ width: '100%', height: 'calc(100vh - 140px)', display: 'flex', flexDirection: 'column', margin: '1rem 0' }}>
            <div className="card-header">
                <h3 className="card-title">Map Columns</h3>
            </div>
            <div className="card-body" style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                    Match your file headers to the system fields.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 20 }}>
                    {fields.map((f) => (
                        <div key={f.key} className="form-group">
                            <label className="form-label">{f.label} {f.required && <span style={{ color: 'red' }}>*</span>}</label>
                            <select
                                className="form-control"
                                value={map[f.key]}
                                onChange={e => setMap({ ...map, [f.key]: e.target.value })}
                            >
                                <option value="">-- Select Header --</option>
                                {headers.map((h, i) => <option key={i} value={h}>{h || `(Column ${i + 1})`}</option>)}
                            </select>
                        </div>
                    ))}
                </div>
            </div>
            <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #e2e8f0', padding: '15px' }}>
                <button className="btn btn-secondary" onClick={onCancel}>Cancel</button>
                <button
                    className="btn btn-primary"
                    disabled={!map.date || !map.particulars}
                    onClick={() => onConfirm(map)}
                >
                    Confirm Mapping
                </button>
            </div>
        </div>
    );
};

// --- 2. STAGING EDITOR ---
const StagingEditor = ({ initialData, metadata, onConfirm, onCancel }) => {
    const [data, setData] = useState(initialData);
    const [errors, setErrors] = useState({});
    const [duplicates, setDuplicates] = useState(new Set());
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState('');
    const [showAutoFixConfirm, setShowAutoFixConfirm] = useState(false);
    
    // Ref for click outside to close the popover
    const autoFixRef = useRef(null);

    // Handle click outside to close popover
    useEffect(() => {
        function handleClickOutside(event) {
            if (autoFixRef.current && !autoFixRef.current.contains(event.target)) {
                setShowAutoFixConfirm(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Analyze Data (Validation & Duplicates)
    useEffect(() => {
        const newErrors = {};
        const seen = new Map();
        const newDupes = new Set();

        data.forEach((row, idx) => {
            const rowErrors = [];
            
            // Validation: Date
            if (!row.date_normalized || !/^\d{4}-\d{2}-\d{2}$/.test(row.date_normalized)) {
                rowErrors.push('Invalid Date');
            }
            
            // Validation: Numbers
            ['Debit', 'Credit', 'Balance'].forEach(f => {
                if (row[f] && isNaN(Number(row[f]))) rowErrors.push('Invalid Amount');
            });

            if (rowErrors.length) newErrors[idx] = rowErrors;

            // Strict Duplicate Check: Date + Amount + Balance
            const amt = (parseFloat(row.Debit) || 0) - (parseFloat(row.Credit) || 0);
            const bal = parseFloat(row.Balance) || 0;
            const key = `${row.date_normalized}|${row.Particulars}|${amt.toFixed(2)}|${bal.toFixed(2)}`;
            
            if (seen.has(key)) {
                newDupes.add(seen.get(key)); // Mark original
                newDupes.add(idx);            // Mark current
            } else {
                seen.set(key, idx);
            }
        });

        setErrors(newErrors);
        setDuplicates(newDupes);
    }, [data]);

    // Actions
    const handleDeleteRow = (index) => {
        const newData = data.filter((_, i) => i !== index);
        setData(newData);
    };

    const handleAutoFix = () => {
        const seen = new Set();
        const cleanedData = [];

        data.forEach(row => {
            const newRow = { ...row };
            
            // Attempt to fix date
            if (!newRow.date_normalized) {
                const d = new Date(newRow.Date);
                if (!isNaN(d)) newRow.date_normalized = d.toISOString().split('T')[0];
            }

            // Clean numbers
            ['Debit', 'Credit', 'Balance'].forEach(f => {
                if (typeof newRow[f] === 'string') {
                    newRow[f] = parseFloat(newRow[f].replace(/[^0-9.-]/g, '')) || 0;
                }
            });

            const validDate = /^\d{4}-\d{2}-\d{2}$/.test(newRow.date_normalized);
            const validAmt = !isNaN(newRow.Debit) || !isNaN(newRow.Credit);

            if (validDate && validAmt) {
                const amt = (newRow.Debit || 0) - (newRow.Credit || 0);
                const bal = newRow.Balance || 0;
                const key = `${newRow.date_normalized}|${newRow.Particulars}|${amt.toFixed(2)}|${bal.toFixed(2)}`;

                if (!seen.has(key)) {
                    seen.add(key);
                    cleanedData.push(newRow);
                }
            }
        });

        setData(cleanedData);
        setShowAutoFixConfirm(false);
    };

    const handleSave = async () => {
        if (Object.keys(errors).length > 0) {
            if (!window.confirm("You still have validation errors. Invalid rows may be rejected. Save anyway?")) return;
        }
        setSaving(true);
        try {
            await onConfirm(data);
        } catch (err) {
            setSaveError(err.message || 'Failed to save data');
            setSaving(false);
        }
    };

    const fmt = (v) => (v && !isNaN(v)) ? Number(v).toFixed(2) : '-';

    return (
        <div className="card" style={{ width: '100%', height: 'calc(100vh - 140px)', display: 'flex', flexDirection: 'column', border: 'none', borderRadius: 0, boxShadow: 'none' }}>
            {/* --- TOOLBAR --- */}
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid #e2e8f0', zIndex: 50 }}>
                <div>
                    <h3 className="card-title" style={{ margin: 0, fontSize: '1.25rem' }}>Review Data</h3>
                    <div style={{ fontSize: '14px', color: '#64748b', marginTop: 6, display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <span style={{ color: '#ef4444', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <i className="material-icons" style={{ fontSize: '16px' }}>error</i> 
                            {Object.keys(errors).length} Errors
                        </span>
                        <span style={{ color: '#f59e0b', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <i className="material-icons" style={{ fontSize: '16px' }}>warning</i>
                            {duplicates.size} Duplicates
                        </span>
                    </div>
                </div>

                {/* AUTO FIX BUTTON & POPOVER */}
                <div className="autofix-wrapper" ref={autoFixRef} style={{ position: 'relative' }}>
                    <button 
                        className={`btn ${showAutoFixConfirm ? 'btn-primary' : 'btn-secondary'}`} 
                        onClick={() => setShowAutoFixConfirm(!showAutoFixConfirm)}
                        style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                        <i className="material-icons" style={{ fontSize: '18px' }}>auto_fix_high</i>
                        <span>Auto Fix Issues</span>
                    </button>

                    {/* HOVER TOOLTIP */}
                    {!showAutoFixConfirm && (
                        <div className="hover-tooltip">
                            <strong>Auto-Fix Actions:</strong>
                            <ul>
                                <li>Removes exact duplicate rows</li>
                                <li>Deletes rows with invalid dates</li>
                                <li>Standardizes number formats</li>
                            </ul>
                        </div>
                    )}

                    {/* CONFIRMATION POPOVER */}
                    {showAutoFixConfirm && (
                        <div className="popover-confirm">
                            <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>
                                Confirm Auto-Fix
                            </h4>
                            <p style={{ margin: 0, fontSize: '13px', color: '#64748b', lineHeight: '1.5' }}>
                                This will remove <strong>{duplicates.size} duplicates</strong> and rows with errors. 
                                <br/>Formatting will be standardized.
                            </p>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
                                <button className="btn btn-sm btn-secondary" onClick={() => setShowAutoFixConfirm(false)}>Cancel</button>
                                <button className="btn btn-sm btn-primary" onClick={handleAutoFix}>Apply</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* --- TABLE --- */}
            <div className="card-body" style={{ flex: 1, overflowY: 'auto', padding: 0 }}>
                {saveError && <div className="alert alert-error" style={{ margin: 15 }}>{saveError}</div>}
                
                <table className="data-view-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead style={{ position: 'sticky', top: 0, background: '#f8fafc', zIndex: 10, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                        <tr>
                            <th style={{ padding: '14px 16px', textAlign: 'left' }}>Date</th>
                            <th style={{ padding: '14px 16px', textAlign: 'left' }}>Particulars</th>
                            <th style={{ padding: '14px 16px', textAlign: 'right' }}>Debit</th>
                            <th style={{ padding: '14px 16px', textAlign: 'right' }}>Credit</th>
                            <th style={{ padding: '14px 16px', textAlign: 'right' }}>Balance</th>
                            <th style={{ padding: '14px 16px', textAlign: 'center', width: 70 }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((row, idx) => {
                            const isError = !!errors[idx];
                            const isDuplicate = duplicates.has(idx);
                            const needsAction = isError || isDuplicate;
                            
                            const bg = isError ? '#fee2e2' : isDuplicate ? '#fef3c7' : 'white';

                            return (
                                <tr key={idx} style={{ backgroundColor: bg, borderBottom: '1px solid #e2e8f0' }}>
                                    <td style={{ padding: '12px 16px', color: isError ? '#ef4444' : 'inherit', fontWeight: isError ? 500 : 400 }}>
                                        {row.date_normalized || row.Date}
                                    </td>
                                    <td style={{ padding: '12px 16px', maxWidth: 350, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {row.Particulars}
                                    </td>
                                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>{fmt(row.Debit)}</td>
                                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>{fmt(row.Credit)}</td>
                                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>{fmt(row.Balance)}</td>
                                    <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                        {needsAction && (
                                            <button
                                                onClick={() => handleDeleteRow(idx)}
                                                style={{ 
                                                    border: 'none', 
                                                    background: 'transparent', 
                                                    cursor: 'pointer', 
                                                    color: '#ef4444', 
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    width: '100%'
                                                }}
                                                title="Delete Row"
                                            >
                                                <i className="material-icons" style={{ fontSize: '20px' }}>delete_outline</i>
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* --- FOOTER --- */}
            <div className="card-footer" style={{ borderTop: '1px solid #e2e8f0', padding: 20, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                <button className="btn btn-secondary" onClick={onCancel} disabled={saving}>Cancel Upload</button>
                <button className="btn btn-success btn-lg" onClick={handleSave} disabled={saving}>
                    {saving ? 'Saving...' : 'Accept & Save'}
                </button>
            </div>

            {/* Styles for Popover & Tooltip */}
            <style>{`
                .autofix-wrapper:hover .hover-tooltip {
                    visibility: visible;
                    opacity: 1;
                    transform: translateY(0);
                }
                .hover-tooltip {
                    visibility: hidden;
                    opacity: 0;
                    position: absolute;
                    top: 130%;
                    right: 0;
                    width: 260px;
                    background: #1e293b;
                    color: white;
                    padding: 12px 16px;
                    border-radius: 8px;
                    font-size: 12px;
                    z-index: 100;
                    transition: all 0.2s ease;
                    pointer-events: none;
                    box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
                    line-height: 1.5;
                }
                .hover-tooltip ul { padding-left: 15px; margin: 6px 0 0 0; }
                
                .popover-confirm {
                    position: absolute;
                    top: 130%;
                    right: 0;
                    width: 320px;
                    background: white;
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    padding: 20px;
                    z-index: 200;
                    box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1);
                    animation: fadeIn 0.15s ease-out;
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(-5px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </div>
    );
};

// --- 3. MAIN UPLOAD PAGE ---
export default function UploadPage({ onSuccess }) {
    const [file, setFile] = useState(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [dragActive, setDragActive] = useState(false)

    // States for staging flow
    const [stagedData, setStagedData] = useState(null)
    const [showPasswordModal, setShowPasswordModal] = useState(false)
    const [filePassword, setFilePassword] = useState('')
    const [showMapper, setShowMapper] = useState(false)
    const [headers, setHeaders] = useState([])
    const [headerRowIndex, setHeaderRowIndex] = useState(0)
    const [userMapping, setUserMapping] = useState(null)

    const handleFileSelect = (e) => {
        const selected = e.target.files?.[0];
        if (selected) {
            if (!selected.name.match(/\.(xlsx|xls|pdf)$/i)) {
                setError('Only .xlsx, .xls, and .pdf files are supported.');
                return;
            }
            setFile(selected);
            setError('');
        }
    };

    const handleUpload = async (password = null, mapping = null) => {
        if (!file) return;
        setLoading(true);
        setError('');

        const formData = new FormData();
        formData.append('file', file);
        if (password) formData.append('password', password);
        if (mapping) formData.append('mapping', JSON.stringify({ map: mapping, headerRowIndex }));

        try {
            const res = await api.post('/api/uploads/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            const data = res.data;

            if (data.requiresPassword) {
                setShowPasswordModal(true);
                setLoading(false);
                return;
            }

            if (data.requiresMapping) {
                setHeaders(data.headers || []);
                setHeaderRowIndex(data.headerRowIndex || 0);
                setShowMapper(true);
                setLoading(false);
                return;
            }

            if (!data.success) {
                throw new Error(data.error || 'Upload failed');
            }

            // NOTE: Removed client-side truncation. No limit applied here — we will accept whatever the server returns.
            if (data.transactions && data.transactions.length > 2000) {
                // Keep full set; log a warning for developers. Server may still enforce size limits (413).
                console.warn(`Loaded ${data.transactions.length} rows — no client-side truncation applied.`);
            }

            // Success -> Go to Staging
            setStagedData({
                transactions: data.transactions,
                metadata: data.metadata,
                filename: data.filename
            });
            setShowPasswordModal(false);
            setShowMapper(false);

        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Upload failed');
        } finally {
            setLoading(false);
        }
    };

    const handleConfirmSave = async (finalTransactions) => {
        try {
            const res = await api.post('/api/uploads/confirm', {
                filename: stagedData.filename,
                metadata: stagedData.metadata,
                transactions: finalTransactions
            });

            if (res.data.success) {
                if (onSuccess) onSuccess(res.data);
                setFile(null);
                setStagedData(null);
            }
        } catch (err) {
            throw new Error(err.response?.data?.error || 'Save failed');
        }
    };

    // Sub-handlers
    const handleMappingConfirm = (map) => { setUserMapping(map); handleUpload(null, map); };
    const handlePasswordSubmit = () => { if (filePassword) handleUpload(filePassword); };

    // --- RENDERS ---

    if (showMapper) {
        return <MappingUI headers={headers} initialMapping={userMapping} onConfirm={handleMappingConfirm} onCancel={() => { setShowMapper(false); setFile(null); }} />;
    }

    if (showPasswordModal) {
        return (
            <div className="upload-container" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="card" style={{ maxWidth: 450, width: '100%' }}>
                    <div className="card-header"><h3 className="card-title">Password Required</h3></div>
                    <div className="card-body">
                        <input type="password" className="form-control" placeholder="Enter file password" value={filePassword} onChange={e => setFilePassword(e.target.value)} autoFocus />
                    </div>
                    <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                        <button className="btn btn-secondary" onClick={() => setShowPasswordModal(false)}>Cancel</button>
                        <button className="btn btn-primary" onClick={handlePasswordSubmit}>Unlock</button>
                    </div>
                </div>
            </div>
        );
    }

    if (stagedData) {
        return <StagingEditor 
            initialData={stagedData.transactions} 
            metadata={stagedData.metadata} 
            onConfirm={handleConfirmSave} 
            onCancel={() => { setStagedData(null); setFile(null); }} 
        />;
    }

    // Default Upload View
    return (
        <div className="upload-container" style={{ width: '100%', height: '100%', padding: '20px' }}>
            <div className="card" style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                <div className="card-header" style={{ padding: '20px', borderBottom: '1px solid #e2e8f0' }}>
                    <h2 className="card-title" style={{ fontSize: '1.5rem', margin: 0 }}>Upload Bank Statement</h2>
                </div>
                <div className="card-body" style={{ flex: 1, padding: '30px', display: 'flex', flexDirection: 'column' }}>
                    <div
                        className={`upload-zone ${dragActive ? 'dragactive' : ''}`}
                        onDragOver={e => { e.preventDefault(); setDragActive(true); }}
                        onDragLeave={() => setDragActive(false)}
                        onDrop={e => {
                            e.preventDefault(); setDragActive(false);
                            if (e.dataTransfer.files[0]) handleFileSelect({ target: { files: e.dataTransfer.files } });
                        }}
                        onClick={() => !loading && document.getElementById('file-input').click()}
                        style={{
                            border: '2px dashed #cbd5e1', 
                            borderRadius: 12, 
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: loading ? 'default' : 'pointer',
                            opacity: loading ? 0.6 : 1,
                            backgroundColor: dragActive ? '#f0f9ff' : '#f8fafc',
                            transition: 'all 0.2s ease',
                            minHeight: '250px'
                        }}
                    >
                        {loading ? (
                            <div className="spinner spinner-lg"></div>
                        ) : (
                            <>
                                <i className="material-icons" style={{ fontSize: '64px', color: '#cbd5e1', marginBottom: '16px' }}>cloud_upload</i>
                                <p style={{ margin: 0, color: '#334155', fontWeight: 600, fontSize: '1.2rem' }}>
                                    Click or Drag file to upload
                                </p>
                                <small style={{ color: '#94a3b8', fontSize: '0.9rem', marginTop: 8, display: 'block' }}>
                                    Supports .xlsx, .xls, .pdf
                                </small>
                            </>
                        )}
                    </div>
                    <input id="file-input" type="file" onChange={handleFileSelect} style={{ display: 'none' }} accept=".xlsx,.xls,.pdf" />

                    {file && !loading && (
                        <div className="file-item" style={{ marginTop: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f1f5f9', padding: 15, borderRadius: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <i className="material-icons" style={{ color: '#64748b' }}>insert_drive_file</i>
                                <span style={{ fontSize: 15, fontWeight: 500 }}>{file.name}</span>
                            </div>
                            <button className="btn btn-sm btn-secondary" onClick={(e) => { e.stopPropagation(); setFile(null); }}>Remove</button>
                        </div>
                    )}

                    {error && <div className="alert alert-error" style={{ marginTop: 20 }}>{error}</div>}
                </div>
                <div className="card-footer" style={{ textAlign: 'right', padding: '20px', borderTop: '1px solid #e2e8f0' }}>
                    <button className="btn btn-primary btn-lg" disabled={!file || loading} onClick={() => handleUpload()} style={{ minWidth: 150 }}>
                        {loading ? 'Processing...' : 'Upload File'}
                    </button>
                </div>
            </div>
        </div>
    );
}
