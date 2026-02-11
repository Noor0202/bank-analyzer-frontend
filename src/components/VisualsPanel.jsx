import React, { useState, useMemo } from 'react';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Treemap,
    BarChart,
    Bar,
    LineChart,
    Line,
    Legend,
    Cell,
    PieChart,
    Pie
} from 'recharts';

// ============================================================================
// 1. UTILITIES & THEME CONSTANTS
// ============================================================================

const COLORS = {
    primary: '#32b8c6',   // Teal
    secondary: '#64748b', // Slate
    success: '#10b981',   // Green
    warning: '#f59e0b',   // Amber
    error: '#ef4444',     // Red
    grid: '#e2e8f0',      // Light Gray
    text: '#1e293b',      // Dark Slate
    bgSuccess: '#d1fae5',
    bgError: '#fee2e2',
    palette: [
        '#32b8c6', '#21808d', '#1d7480', // Teals
        '#f59e0b', '#d97706',            // Ambers
        '#ef4444', '#b91c1c',            // Reds
        '#64748b', '#475569'             // Slates
    ]
};

const formatCurrency = (val) => `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const parseDate = (dateStr) => {
    if (!dateStr) return new Date();
    // Handle DD-MM-YYYY
    if (typeof dateStr === 'string' && /^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
        const [d, m, y] = dateStr.split('-');
        return new Date(y, m - 1, d);
    }
    const d = new Date(dateStr);
    return isNaN(d) ? new Date() : d;
};

const getPercentile = (arr, p) => {
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const index = (sorted.length - 1) * p;
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    const weight = index - lower;
    return sorted[lower] * (1 - weight) + sorted[upper] * weight;
};

// ============================================================================
// 2. HELPER COMPONENTS
// ============================================================================

// Error Boundary
class ChartErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }
    static getDerivedStateFromError(error) { return { hasError: true }; }
    componentDidCatch(error, errorInfo) { console.error("Chart Error:", error, errorInfo); }
    render() {
        if (this.state.hasError) {
            return (
                <div className="chart-error-placeholder">
                    <span>Visual unavailable for this dataset.</span>
                </div>
            );
        }
        return this.props.children;
    }
}

// Custom Tooltip
const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        return (
            <div className="custom-chart-tooltip">
                <p className="tooltip-header">{label}</p>
                {payload.map((entry, idx) => (
                    <div key={idx} className="tooltip-row">
                        <span className="tooltip-dot" style={{ backgroundColor: entry.color || entry.fill }}></span>
                        <span className="tooltip-name">{entry.name}:</span>
                        <span className="tooltip-value">
                            {typeof entry.value === 'number' ? formatCurrency(entry.value) : entry.value}
                        </span>
                    </div>
                ))}
            </div>
        );
    }
    return null;
};

// Treemap Node
const CustomTreemapContent = (props) => {
    const { x, y, width, height, index, name, value, onSelect } = props;
    if (width < 20 || height < 20) return null;
    
    return (
        <g onClick={() => onSelect && onSelect(name)} style={{ cursor: 'pointer' }}>
            <rect
                x={x}
                y={y}
                width={width}
                height={height}
                fill={COLORS.palette[index % COLORS.palette.length]}
                stroke="#fff"
                strokeWidth={2}
                rx={4}
                ry={4}
                style={{ transition: 'all 0.2s', opacity: 0.9 }}
            />
            {width > 60 && height > 30 && (
                <>
                    <text x={x + width / 2} y={y + height / 2 - 2} textAnchor="middle" fill="#fff" fontSize={12} fontWeight={600} style={{ pointerEvents: 'none' }}>
                        {name.length > 12 ? name.substring(0, 10) + '..' : name}
                    </text>
                    <text x={x + width / 2} y={y + height / 2 + 12} textAnchor="middle" fill="rgba(255,255,255,0.9)" fontSize={11} style={{ pointerEvents: 'none' }}>
                        {formatCurrency(value)}
                    </text>
                </>
            )}
        </g>
    );
};

// ============================================================================
// 3. SUB-COMPONENTS (Layouts)
// ============================================================================

const GlobalVisuals = ({ filteredData, onSelectTag }) => {
    const today = new Date(); // Reference date for aging

    // --- LOGIC ENGINE ---
    const stats = useMemo(() => {
        // Init aggregators
        const tagMap = {}; // { tag: { debit, credit, maxDate } }
        const monthMap = {}; // { "YYYY-MM": { debit, credit, dateObj } }
        const payeeMap = {}; // { payee: amount }
        const debitsList = [];
        
        let totalIncome = 0;
        let totalExpense = 0;
        let totalExposure = 0;
        
        // 1. Single Pass Aggregation
        filteredData.forEach(tx => {
            const d = parseFloat(tx.debit || 0);
            const c = parseFloat(tx.credit || 0);
            const dateObj = parseDate(tx.date_original);
            const tag = tx.tags || 'Untagged';
            const particulars = (tx.particulars || 'Unknown').trim();

            // KPI Sums
            totalIncome += c;
            totalExpense += d;

            // Group by Tag (Helper Table Logic)
            if (!tagMap[tag]) tagMap[tag] = { debit: 0, credit: 0, lastDate: null };
            tagMap[tag].debit += d;
            tagMap[tag].credit += c;
            if (!tagMap[tag].lastDate || dateObj > tagMap[tag].lastDate) {
                tagMap[tag].lastDate = dateObj;
            }

            // Group by Month (Trend)
            const monthKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
            if (!monthMap[monthKey]) monthMap[monthKey] = { date: dateObj, debit: 0, credit: 0 };
            monthMap[monthKey].debit += d;
            monthMap[monthKey].credit += c;

            // Group by Payee (Top Payees) - Only Expenses
            if (d > 0) {
                // Clean particulars: remove numbers/special chars to group better
                const cleanName = particulars.replace(/[^a-zA-Z\s]/g, ' ').substring(0, 20).trim().toUpperCase();
                if (cleanName.length > 2) {
                    payeeMap[cleanName] = (payeeMap[cleanName] || 0) + d;
                }
                debitsList.push({ ...tx, amount: d, dateObj });
            }
        });

        // 2. Compute Derived Metrics (Risk, Aging, Lists)
        const agingBuckets = { low: 0, medium: 0, high: 0 }; // low: 0-30, med: 31-90, high: 90+
        const processedTags = Object.entries(tagMap).map(([tagName, data]) => {
            const riskBalance = data.debit - data.credit; // Logic: Debit - Credit
            let inactivityDays = 0;
            if (data.lastDate) {
                inactivityDays = Math.ceil((today - data.lastDate) / (1000 * 60 * 60 * 24));
            }

            // If RiskBalance > 0, we have exposure
            if (riskBalance > 1) { // Threshold > 1 to ignore floating point dust
                totalExposure += riskBalance;
                if (inactivityDays <= 30) agingBuckets.low += riskBalance;
                else if (inactivityDays <= 90) agingBuckets.medium += riskBalance;
                else agingBuckets.high += riskBalance;
            }

            return {
                tag: tagName,
                debit: data.debit,
                credit: data.credit,
                riskBalance,
                inactivityDays,
                riskScore: (riskBalance > 0 ? riskBalance : 0) * inactivityDays
            };
        });

        // 3. Sort & Slice Lists
        const trendData = Object.values(monthMap)
            .sort((a, b) => a.date - b.date)
            .map(m => ({
                date: m.date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
                debit: m.debit,
                credit: m.credit
            }));

        const topPayees = Object.entries(payeeMap)
            .map(([name, amount]) => ({ name, amount }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 5);

        // Dynamic Threshold for "Large Debits": 90th percentile, or 0 if few items
        const debitValues = debitsList.map(d => d.amount);
        const largeThreshold = debitValues.length > 5 ? getPercentile(debitValues, 0.90) : 0;
        
        const largeDebits = debitsList
            .filter(d => d.amount >= largeThreshold)
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 10);

        const riskyTags = processedTags
            .filter(t => t.riskBalance > 1)
            .sort((a, b) => b.riskScore - a.riskScore)
            .slice(0, 5);

        // Treemap Data (Expense Distribution)
        const expenseDistribution = processedTags
            .filter(t => t.debit > 0)
            .map(t => ({ name: t.tag, size: t.debit }))
            .sort((a, b) => b.size - a.size);

        // Risk Concentration Top 1
        const top1Risk = processedTags.reduce((max, t) => (t.riskBalance > max.riskBalance ? t : max), { riskBalance: 0 });
        const top1Conc = totalExposure > 0 ? (top1Risk.riskBalance / totalExposure) * 100 : 0;

        return {
            kpi: { totalIncome, totalExpense, netFlow: totalIncome - totalExpense, totalExposure },
            trendData,
            topPayees,
            largeDebits,
            riskyTags,
            agingBuckets,
            expenseDistribution,
            riskConcentration: { top1Name: top1Risk.tag, top1Conc },
            hasData: filteredData.length > 0
        };

    }, [filteredData]);

    if (!stats.hasData) {
        return <div className="no-data-state">No transaction data available for the selected period.</div>;
    }

    const riskPieData = [
        { name: 'Top 1 Exposure', value: stats.riskConcentration.top1Conc, fill: COLORS.error },
        { name: 'Others', value: 100 - stats.riskConcentration.top1Conc, fill: COLORS.secondary }
    ];

    return (
        <div className="visuals-grid animate-fadeIn">
            
            {/* 1. KPI HEADER */}
            <div className="kpi-row">
                <div className="kpi-card success">
                    <span className="kpi-label">Total Income</span>
                    <span className="kpi-value text-success">{formatCurrency(stats.kpi.totalIncome)}</span>
                </div>
                <div className="kpi-card error">
                    <span className="kpi-label">Total Expense</span>
                    <span className="kpi-value text-error">{formatCurrency(stats.kpi.totalExpense)}</span>
                </div>
                <div className="kpi-card">
                    <span className="kpi-label">Net Flow</span>
                    <span className={`kpi-value ${stats.kpi.netFlow >= 0 ? 'text-success' : 'text-error'}`}>
                        {formatCurrency(stats.kpi.netFlow)}
                    </span>
                </div>
                <div className="kpi-card warning">
                    <span className="kpi-label">Receivable Exposure</span>
                    <span className="kpi-value text-warning">{formatCurrency(stats.kpi.totalExposure)}</span>
                </div>
            </div>

            {/* 2. TRENDS */}
            <div className="card full-width">
                <div className="card-header"><h4 className="card-title">Income vs Expense Trend</h4></div>
                <div className="card-body h-300">
                    <ChartErrorBoundary>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats.trendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="gradInc" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={COLORS.success} stopOpacity={0.2}/>
                                        <stop offset="95%" stopColor={COLORS.success} stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="gradExp" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={COLORS.error} stopOpacity={0.2}/>
                                        <stop offset="95%" stopColor={COLORS.error} stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                                <XAxis dataKey="date" tick={{fontSize: 11}} axisLine={false} tickLine={false} />
                                <YAxis hide />
                                <Tooltip content={<CustomTooltip />} />
                                <Legend />
                                <Area type="monotone" dataKey="credit" stroke={COLORS.success} fill="url(#gradInc)" name="Income" strokeWidth={2} />
                                <Area type="monotone" dataKey="debit" stroke={COLORS.error} fill="url(#gradExp)" name="Expense" strokeWidth={2} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </ChartErrorBoundary>
                </div>
            </div>

            {/* 3. TREEMAP (EXPENSE) */}
            <div className="card full-width">
                <div className="card-header"><h4 className="card-title">Where Money Goes (Expense Distribution)</h4></div>
                <div className="card-body h-280">
                    <ChartErrorBoundary>
                        {stats.expenseDistribution.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <Treemap
                                    data={stats.expenseDistribution}
                                    dataKey="size"
                                    aspectRatio={4 / 3}
                                    stroke="#fff"
                                    content={<CustomTreemapContent onSelect={onSelectTag} />}
                                >
                                    <Tooltip content={<CustomTooltip />} />
                                </Treemap>
                            </ResponsiveContainer>
                        ) : <div className="no-data-msg">No expense data available</div>}
                    </ChartErrorBoundary>
                </div>
            </div>

            {/* 4. PAYEES & LARGE DEBITS */}
            <div className="card">
                <div className="card-header"><h4 className="card-title">Top Payees</h4></div>
                <div className="card-body h-300">
                    <ChartErrorBoundary>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart layout="vertical" data={stats.topPayees} margin={{ left: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={COLORS.grid} />
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" width={110} tick={{fontSize: 11}} interval={0} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="amount" fill={COLORS.secondary} radius={[0, 4, 4, 0]} barSize={24} name="Amount" />
                            </BarChart>
                        </ResponsiveContainer>
                    </ChartErrorBoundary>
                </div>
            </div>

            <div className="card">
                <div className="card-header"><h4 className="card-title">Largest Single Debits</h4></div>
                <div className="card-body h-300 scroll-y">
                    <div className="list-container">
                        {stats.largeDebits.map((tx, idx) => (
                            <div key={idx} className="list-item">
                                <div className="list-row-main">
                                    <span className="text-error font-bold">{formatCurrency(tx.amount)}</span>
                                    <span className="list-date">{tx.dateObj.toLocaleDateString()}</span>
                                </div>
                                <div className="list-desc" title={tx.particulars}>{tx.particulars}</div>
                                <div className="list-tag">{tx.tags || 'Untagged'}</div>
                            </div>
                        ))}
                        {stats.largeDebits.length === 0 && <div className="no-data-msg">No significant debits found.</div>}
                    </div>
                </div>
            </div>

            {/* 5. RISK SECTION (Only if Exposure > 0) */}
            {stats.kpi.totalExposure > 0 && (
                <>
                    <div className="card">
                        <div className="card-header"><h4 className="card-title">Risk Concentration</h4></div>
                        <div className="card-body h-250 flex-center">
                            <div className="chart-relative-container">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={riskPieData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={60}
                                            outerRadius={80}
                                            startAngle={90}
                                            endAngle={-270}
                                            dataKey="value"
                                            stroke="none"
                                        >
                                            {riskPieData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.fill} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="chart-center-text">
                                    <span className="center-value text-error">{Math.round(stats.riskConcentration.top1Conc)}%</span>
                                    <span className="center-label">Top 1 Risk</span>
                                    <span className="center-sub">{stats.riskConcentration.top1Name}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="card">
                        <div className="card-header"><h4 className="card-title">Top Risky Tags (Amt × Age)</h4></div>
                        <div className="card-body h-250 scroll-y">
                            <div className="list-container">
                                {stats.riskyTags.map((tag, idx) => (
                                    <div key={idx} className="list-item risk-item">
                                        <div className="list-row-main">
                                            <span className="risk-rank">#{idx + 1} {tag.tag}</span>
                                        </div>
                                        <div className="list-row-sub">
                                            <span className="text-error font-bold">{formatCurrency(tag.riskBalance)}</span>
                                            <span className="risk-days">{tag.inactivityDays} days inactive</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="card full-width">
                        <div className="card-header"><h4 className="card-title">Recovery Urgency (Aging)</h4></div>
                        <div className="card-body">
                            <div className="aging-bar-container">
                                {['low', 'medium', 'high'].map(key => {
                                    const amount = stats.agingBuckets[key];
                                    const pct = (amount / stats.kpi.totalExposure) * 100;
                                    const color = key === 'low' ? COLORS.success : key === 'medium' ? COLORS.warning : COLORS.error;
                                    if (pct <= 0) return null;
                                    return (
                                        <div 
                                            key={key} 
                                            className="aging-bar-segment" 
                                            style={{ width: `${pct}%`, backgroundColor: color }} 
                                            title={`${key.toUpperCase()}: ${formatCurrency(amount)}`} 
                                        />
                                    );
                                })}
                            </div>
                            <div className="aging-legend">
                                <span className="legend-item"><span className="dot bg-success"></span> 0-30 Days</span>
                                <span className="legend-item"><span className="dot bg-warning"></span> 31-90 Days</span>
                                <span className="legend-item"><span className="dot bg-error"></span> 90+ Days</span>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

const SingleTagVisuals = ({ filteredData, tag }) => {
    // Logic similar to Global but filtered
    const tagStats = useMemo(() => {
        const txs = filteredData.filter(t => t.tags === tag);
        const monthly = {};
        const merchants = {};
        
        txs.forEach(t => {
            const dateObj = parseDate(t.date_original);
            const mKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
            const mLabel = dateObj.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
            
            if(!monthly[mKey]) monthly[mKey] = { date: dateObj, label: mLabel, volume: 0 };
            monthly[mKey].volume += parseFloat(t.debit) || parseFloat(t.credit) || 0;

            const name = (t.particulars || 'Unknown').substring(0, 15);
            merchants[name] = (merchants[name] || 0) + 1;
        });

        const timeline = Object.values(monthly).sort((a,b) => a.date - b.date);
        const topMerchants = Object.entries(merchants)
            .map(([name, count]) => ({ name, count }))
            .sort((a,b) => b.count - a.count)
            .slice(0, 5);

        return { timeline, topMerchants, count: txs.length };
    }, [filteredData, tag]);

    if (tagStats.count === 0) return <div className="no-data-msg">No data for tag: {tag}</div>;

    return (
        <div className="visuals-grid animate-slideUp">
            <div className="card full-width">
                <div className="card-header border-b pb-2 mb-4">
                    <h4 className="card-title">Behavioral Timeline: <span style={{color: COLORS.primary}}>{tag}</span></h4>
                </div>
                <div className="card-body h-300">
                    <ChartErrorBoundary>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={tagStats.timeline}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                                <XAxis dataKey="label" tick={{fontSize: 11}} axisLine={false} tickLine={false} />
                                <YAxis hide />
                                <Tooltip cursor={{fill: 'transparent'}} content={<CustomTooltip />} />
                                <Bar dataKey="volume" fill={COLORS.primary} radius={[4, 4, 0, 0]} name="Volume" />
                            </BarChart>
                        </ResponsiveContainer>
                    </ChartErrorBoundary>
                </div>
            </div>

            <div className="card">
                <div className="card-header"><h4 className="card-title">Top Sources / Merchants</h4></div>
                <div className="card-body h-250">
                    <ChartErrorBoundary>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart layout="vertical" data={tagStats.topMerchants} margin={{left: 10}}>
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 11}} interval={0} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="count" fill={COLORS.secondary} radius={[0, 4, 4, 0]} barSize={20} name="Count" />
                            </BarChart>
                        </ResponsiveContainer>
                    </ChartErrorBoundary>
                </div>
            </div>
        </div>
    );
};

const ComparisonVisuals = ({ filteredData, localTags }) => {
    // Logic: Multi-line chart
    const comparisonData = useMemo(() => {
        const map = new Map();
        filteredData.forEach(tx => {
            if (localTags.includes(tx.tags)) {
                const d = parseDate(tx.date_original);
                const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                const label = d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
                
                if (!map.has(k)) {
                    const entry = { date: label, rawDate: d };
                    localTags.forEach(t => entry[t] = 0);
                    map.set(k, entry);
                }
                // Compare Debits (Spending)
                map.get(k)[tx.tags] += parseFloat(tx.debit || 0);
            }
        });
        return Array.from(map.values()).sort((a, b) => a.rawDate - b.rawDate);
    }, [filteredData, localTags]);

    return (
        <div className="card animate-fadeIn full-width">
            <div className="card-header"><h4 className="card-title">Spending Contrast (Monthly)</h4></div>
            <div className="card-body h-400">
                <ChartErrorBoundary>
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={comparisonData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                            <XAxis dataKey="date" tick={{fontSize: 11}} axisLine={false} tickLine={false} />
                            <YAxis hide />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend wrapperStyle={{ paddingTop: '10px' }} />
                            {localTags.map((tag, idx) => (
                                <Line 
                                    key={tag} 
                                    type="monotone" 
                                    dataKey={tag} 
                                    stroke={COLORS.palette[idx % COLORS.palette.length]} 
                                    strokeWidth={3} 
                                    dot={{r: 4}}
                                    activeDot={{r: 6}}
                                />
                            ))}
                        </LineChart>
                    </ResponsiveContainer>
                </ChartErrorBoundary>
            </div>
        </div>
    );
};

// ============================================================================
// 4. MAIN COMPONENT
// ============================================================================

export default function VisualsPanel({
    transactions = [],
    allTags = [],
    selectedTag = null,
    onSelectTag,
    className = ''
}) {
    const [timeRange, setTimeRange] = useState('all'); 
    const [localTags, setLocalTags] = useState(selectedTag ? [selectedTag] : []);
    const [tagSearch, setTagSearch] = useState('');

    React.useEffect(() => {
        if (selectedTag && !localTags.includes(selectedTag)) {
            setLocalTags([selectedTag]);
        }
    }, [selectedTag]);

    const filteredData = useMemo(() => {
        const now = new Date();
        let cutoffDate = new Date('1900-01-01');

        if (timeRange === '3m') cutoffDate.setMonth(now.getMonth() - 3);
        else if (timeRange === '6m') cutoffDate.setMonth(now.getMonth() - 6);
        else if (timeRange === 'ytd') cutoffDate = new Date(now.getFullYear(), 0, 1);

        return transactions
            .filter(tx => parseDate(tx.date_original) >= cutoffDate)
            .sort((a, b) => parseDate(a.date_original) - parseDate(b.date_original));
    }, [transactions, timeRange]);

    const handleLocalTagSelect = (tag) => {
        let newTags = [];
        if (localTags.includes(tag)) {
            newTags = localTags.filter(t => t !== tag);
        } else {
            if (localTags.length >= 3) return;
            newTags = [...localTags, tag];
        }
        setLocalTags(newTags);
        if (newTags.length === 1 && onSelectTag) onSelectTag(newTags[0]);
        else if (newTags.length === 0 && onSelectTag) onSelectTag(null);
        setTagSearch('');
    };

    const handleExportVisualData = () => {
        const headers = ['Date', 'Debit', 'Credit', 'Tag'];
        const rows = filteredData.map(tx => 
            [tx.date_original, tx.debit, tx.credit, tx.tags || 'Untagged'].join(',')
        );
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `visuals_data.csv`);
        document.body.appendChild(link);
        link.click();
        link.remove();
    };

    return (
        <div className={`visuals-panel ${className} flex flex-col h-full`}>
            {/* Toolbar */}
            <div className="visuals-toolbar">
                <div className="toolbar-left">
                    <span className="toolbar-label">
                        {localTags.length === 0 ? "Global View" : "Comparing:"}
                    </span>
                    <div className="tags-pill-container">
                        {localTags.map(tag => (
                            <span key={tag} className="tag-pill">
                                {tag}
                                <button onClick={() => handleLocalTagSelect(tag)}>×</button>
                            </span>
                        ))}
                    </div>
                    {localTags.length < 3 && (
                        <div className="tag-search-wrapper">
                            <input 
                                type="text" 
                                placeholder={localTags.length === 0 ? "Filter tag..." : "+ Add tag"}
                                value={tagSearch}
                                onChange={(e) => setTagSearch(e.target.value)}
                                className="tag-input-mini"
                            />
                            {tagSearch && (
                                <div className="tag-dropdown">
                                    {allTags.filter(t => t.toLowerCase().includes(tagSearch.toLowerCase()) && !localTags.includes(t)).map(t => (
                                        <div key={t} onClick={() => handleLocalTagSelect(t)} className="tag-option">{t}</div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="toolbar-right">
                    <div className="time-toggle">
                        {['3m', '6m', 'ytd', 'all'].map(t => (
                            <button
                                key={t}
                                onClick={() => setTimeRange(t)}
                                className={`time-btn ${timeRange === t ? 'active' : ''}`}
                            >
                                {t.toUpperCase()}
                            </button>
                        ))}
                    </div>
                    <button onClick={handleExportVisualData} className="btn-icon" title="Export CSV">
                        ⬇ CSV
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="visuals-content">
                {localTags.length === 0 && <GlobalVisuals filteredData={filteredData} onSelectTag={handleLocalTagSelect} />}
                {localTags.length === 1 && <SingleTagVisuals filteredData={filteredData} tag={localTags[0]} />}
                {localTags.length > 1 && <ComparisonVisuals filteredData={filteredData} localTags={localTags} />}
            </div>
        </div>
    );
}