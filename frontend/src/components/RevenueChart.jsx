import { useEffect, useState, useRef, useCallback } from 'react';
import { getRevenue, extractRevenue } from '../api';
import { TrendingUp, DollarSign, ShoppingCart, ChevronDown } from 'lucide-react';

function lastNDays(n) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    const utcMs = Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() - (n - 1 - i),
    );
    return new Date(utcMs).toISOString().slice(0, 10);
  });
}

function fmtDate(iso) {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

function fmtMoney(v) {
  if (v >= 1000) return `$${(v / 1000).toFixed(1)}k`;
  return `$${v.toFixed(0)}`;
}

// ─── SVG Line/Area Chart ──────────────────────────────────────────────────
function LineChart({ days, totalSeries, productSeries, productName, tooltip, onHover }) {
  const W = 600, H = 180;
  const PAD = { top: 16, right: 16, bottom: 28, left: 52 };
  const chartW = W - PAD.left - PAD.right;
  const chartH = H - PAD.top - PAD.bottom;

  const allVals = [...totalSeries, ...productSeries].filter(v => v > 0);
  const maxVal  = allVals.length ? Math.max(...allVals) * 1.15 : 100;
  const minVal  = 0;
  const range   = maxVal - minVal || 1;

  const toX = (i) => PAD.left + (i / (days.length - 1)) * chartW;
  const toY = (v) => PAD.top + chartH - ((v - minVal) / range) * chartH;

  const pathD = (series) =>
    series.map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`).join(' ');

  const areaD = (series, color) => {
    const line = pathD(series);
    const lastX = toX(series.length - 1).toFixed(1);
    const baseY = (PAD.top + chartH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${PAD.left} ${baseY} Z`;
  };

  // Y-axis ticks
  const ticks = 4;
  const yTicks = Array.from({ length: ticks + 1 }, (_, i) => minVal + (range / ticks) * i);

  const hasProduct = productSeries.some(v => v > 0);

  return (
    <svg
      width="100%" viewBox={`0 0 ${W} ${H}`}
      style={{ display: 'block', overflow: 'visible', cursor: 'crosshair' }}
      onMouseLeave={() => onHover(null)}
    >
      <defs>
        <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="gradProduct" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#16a34a" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#16a34a" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Grid lines */}
      {yTicks.map((t, i) => (
        <g key={i}>
          <line
            x1={PAD.left} y1={toY(t)} x2={PAD.left + chartW} y2={toY(t)}
            stroke="var(--border)" strokeWidth="1" strokeDasharray="3 4"
          />
          <text x={PAD.left - 6} y={toY(t) + 4} textAnchor="end"
            fontSize="9.5" fill="var(--text-3)" fontFamily="var(--mono)">
            {fmtMoney(t)}
          </text>
        </g>
      ))}

      {/* X-axis labels — cada 5 días */}
      {days.map((day, i) => {
        if (i % 5 !== 0 && i !== days.length - 1) return null;
        return (
          <text key={day} x={toX(i)} y={H - 6} textAnchor="middle"
            fontSize="9" fill="var(--text-3)" fontFamily="var(--font)">
            {fmtDate(day)}
          </text>
        );
      })}

      {/* Area fills */}
      <path d={areaD(totalSeries)} fill="url(#gradTotal)" />
      {hasProduct && <path d={areaD(productSeries)} fill="url(#gradProduct)" />}

      {/* Lines */}
      <path d={pathD(totalSeries)} fill="none" stroke="#2563eb" strokeWidth="2.2"
        strokeLinecap="round" strokeLinejoin="round" />
      {hasProduct && (
        <path d={pathD(productSeries)} fill="none" stroke="#16a34a" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 3" />
      )}

      {/* Hover interaction overlay */}
      {days.map((day, i) => (
        <rect
          key={day}
          x={i === 0 ? PAD.left : (toX(i) + toX(i - 1)) / 2}
          y={PAD.top}
          width={i === 0
            ? (toX(1) + toX(0)) / 2 - PAD.left
            : i === days.length - 1
              ? PAD.left + chartW - (toX(i) + toX(i - 1)) / 2
              : (toX(i + 1) - toX(i - 1)) / 2}
          height={chartH}
          fill="transparent"
          onMouseEnter={() => onHover(i)}
        />
      ))}

      {/* Tooltip vertical line + dots */}
      {tooltip !== null && (
        <>
          <line
            x1={toX(tooltip)} y1={PAD.top}
            x2={toX(tooltip)} y2={PAD.top + chartH}
            stroke="var(--text-3)" strokeWidth="1" strokeDasharray="3 3"
          />
          <circle cx={toX(tooltip)} cy={toY(totalSeries[tooltip])}
            r="4" fill="#2563eb" stroke="white" strokeWidth="2" />
          {hasProduct && (
            <circle cx={toX(tooltip)} cy={toY(productSeries[tooltip])}
              r="4" fill="#16a34a" stroke="white" strokeWidth="2" />
          )}
        </>
      )}
    </svg>
  );
}

// ─── Tooltip flotante ─────────────────────────────────────────────────────
function TooltipBox({ days, totalSeries, productSeries, tooltipIdx, productName }) {
  if (tooltipIdx === null) return null;
  const t = totalSeries[tooltipIdx] ?? 0;
  const p = productSeries[tooltipIdx] ?? 0;
  const hasProduct = productSeries.some(v => v > 0);
  return (
    <div style={{
      position: 'absolute', top: 8, right: 12,
      background: 'var(--surface)', border: '1px solid var(--border)',
      borderRadius: 8, padding: '8px 12px', fontSize: 12, minWidth: 160,
      boxShadow: 'var(--shadow-md)', pointerEvents: 'none', zIndex: 10,
    }}>
      <div style={{ fontWeight: 700, color: 'var(--text-2)', marginBottom: 6, fontSize: 11 }}>
        {new Date(days[tooltipIdx] + 'T12:00:00').toLocaleDateString('es', { day: '2-digit', month: 'short' })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4 }}>
        <div style={{ width: 8, height: 2, background: '#2563eb', borderRadius: 1 }} />
        <span style={{ color: 'var(--text-3)' }}>Total empresa</span>
        <span style={{ fontWeight: 700, fontFamily: 'var(--mono)', marginLeft: 'auto', color: '#2563eb' }}>
          ${t.toFixed(2)}
        </span>
      </div>
      {hasProduct && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div style={{ width: 8, height: 0, borderTop: '2px dashed #16a34a', borderRadius: 1 }} />
          <span style={{ color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 90 }}>{productName}</span>
          <span style={{ fontWeight: 700, fontFamily: 'var(--mono)', marginLeft: 'auto', color: '#16a34a' }}>
            ${p.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────
export default function RevenueChart() {
  const [loading, setLoading]       = useState(true);
  const [orders, setOrders]         = useState([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [tooltipIdx, setTooltipIdx] = useState(null);
  const [open, setOpen]             = useState(false);
  const selectRef = useRef(null);

  useEffect(() => {
    getRevenue()
      .then(r => setOrders(extractRevenue(r)))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  // Cierra el dropdown si se hace click afuera
  useEffect(() => {
    const handler = (e) => { if (selectRef.current && !selectRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const days = lastNDays(30);

  // Todos los productos que aparecen en pedidos
  const productMap = {};
  orders.forEach(o => o.items.forEach(it => {
    if (!productMap[it.product.id]) productMap[it.product.id] = it.product.name;
  }));
  const productList = Object.entries(productMap).sort((a, b) => a[1].localeCompare(b[1]));

  // Ganancia por día
  const totalByDay = {};
  const productByDay = {};
  days.forEach(d => { totalByDay[d] = 0; productByDay[d] = 0; });

  orders.forEach(o => {
    if (!(day in totalByDay)) return;
    o.items.forEach(it => {
      const rev = Number(it.priceAtOrder) * it.quantity;
      totalByDay[day] += rev;
      if (String(it.product.id) === String(selectedProduct)) {
        productByDay[day] += rev;
      }
    });
  });

  const totalSeries   = days.map(d => totalByDay[d]);
  const productSeries = days.map(d => productByDay[d]);

  // KPIs del período
  const totalRevenue    = totalSeries.reduce((s, v) => s + v, 0);
  const productRevenue  = productSeries.reduce((s, v) => s + v, 0);
  const activeDays      = totalSeries.filter(v => v > 0).length;
  const avgPerDay       = activeDays ? totalRevenue / activeDays : 0;
  const totalOrders     = orders.length;

  const selectedName = selectedProduct ? (productMap[selectedProduct] || 'Producto') : '';

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 120, gap: 8, color: 'var(--text-3)', fontSize: 13 }}>
      <div className="spinner" /> Cargando ganancias...
    </div>
  );

  return (
    <div className="card" style={{ padding: '20px 24px' }}>
      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-1)', display: 'flex', alignItems: 'center', gap: 7 }}>
            <TrendingUp size={15} color="var(--accent)" />
            Ganancias — últimos 30 días
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 3 }}>
            Solo pedidos despachados · Comparativa empresa vs producto
          </div>
        </div>

        {/* Custom select de producto */}
        <div ref={selectRef} style={{ position: 'relative', userSelect: 'none' }}>
          <button
            onClick={() => setOpen(o => !o)}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '7px 12px', borderRadius: 8, cursor: 'pointer',
              background: selectedProduct ? 'var(--green-soft)' : 'var(--surface-2)',
              border: `1px solid ${selectedProduct ? 'rgba(22,163,74,.35)' : 'var(--border)'}`,
              fontSize: 12, fontWeight: 600,
              color: selectedProduct ? '#16a34a' : 'var(--text-2)',
              minWidth: 200, justifyContent: 'space-between',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}>
              {selectedProduct ? selectedName : 'Ver producto específico...'}
            </span>
            <ChevronDown size={13} style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
          </button>

          {open && (
            <div style={{
              position: 'absolute', right: 0, top: 'calc(100% + 4px)',
              background: 'var(--surface)', border: '1px solid var(--border)',
              borderRadius: 10, boxShadow: 'var(--shadow-md)', zIndex: 50,
              minWidth: 240, maxHeight: 260, overflowY: 'auto',
              padding: '4px 0',
            }}>
              <div
                onClick={() => { setSelectedProduct(''); setOpen(false); }}
                style={{
                  padding: '9px 14px', fontSize: 12, cursor: 'pointer',
                  color: !selectedProduct ? 'var(--accent)' : 'var(--text-2)',
                  fontWeight: !selectedProduct ? 700 : 400,
                  background: !selectedProduct ? 'var(--accent-soft)' : 'transparent',
                }}
                onMouseEnter={e => e.currentTarget.style.background = !selectedProduct ? 'var(--accent-soft)' : 'var(--surface-2)'}
                onMouseLeave={e => e.currentTarget.style.background = !selectedProduct ? 'var(--accent-soft)' : 'transparent'}
              >
                Sin filtro de producto
              </div>
              {productList.length === 0 && (
                <div style={{ padding: '9px 14px', fontSize: 12, color: 'var(--text-3)' }}>Sin productos en pedidos</div>
              )}
              {productList.map(([id, name]) => (
                <div
                  key={id}
                  onClick={() => { setSelectedProduct(id); setOpen(false); }}
                  style={{
                    padding: '9px 14px', fontSize: 12, cursor: 'pointer',
                    color: String(selectedProduct) === String(id) ? '#16a34a' : 'var(--text-2)',
                    fontWeight: String(selectedProduct) === String(id) ? 700 : 400,
                    background: String(selectedProduct) === String(id) ? 'var(--green-soft)' : 'transparent',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}
                  onMouseEnter={e => { if (String(selectedProduct) !== String(id)) e.currentTarget.style.background = 'var(--surface-2)'; }}
                  onMouseLeave={e => { if (String(selectedProduct) !== String(id)) e.currentTarget.style.background = 'transparent'; }}
                >
                  {name}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── KPI mini-row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 18 }}>
        <div style={{ padding: '10px 14px', background: 'var(--surface-2)', borderRadius: 8 }}>
          <div style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>
            {selectedProduct ? `Ganancia — ${selectedName}` : 'Ganancia total empresa'}
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#2563eb', fontFamily: 'var(--mono)', lineHeight: 1 }}>
            ${(selectedProduct ? productRevenue : totalRevenue).toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div style={{ padding: '10px 14px', background: 'var(--surface-2)', borderRadius: 8 }}>
          <div style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>
            Promedio por día activo
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-1)', fontFamily: 'var(--mono)', lineHeight: 1 }}>
            ${avgPerDay.toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div style={{ padding: '10px 14px', background: 'var(--surface-2)', borderRadius: 8 }}>
          <div style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>
            Pedidos despachados
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-1)', fontFamily: 'var(--mono)', lineHeight: 1 }}>
              {totalOrders}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-3)', paddingTop: 6 }}>en {activeDays} días</div>
          </div>
        </div>
      </div>

      {/* ── Gráfica ── */}
      <div style={{ position: 'relative' }}>
        {totalRevenue === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 160, gap: 8, color: 'var(--text-3)' }}>
            <DollarSign size={32} strokeWidth={1} />
            <p style={{ fontSize: 13 }}>Sin pedidos despachados en los últimos 30 días</p>
          </div>
        ) : (
          <>
            <LineChart
              days={days}
              totalSeries={totalSeries}
              productSeries={productSeries}
              productName={selectedName}
              tooltip={tooltipIdx}
              onHover={setTooltipIdx}
            />
            <TooltipBox
              days={days}
              totalSeries={totalSeries}
              productSeries={productSeries}
              tooltipIdx={tooltipIdx}
              productName={selectedName}
            />
          </>
        )}
      </div>

      {/* ── Leyenda ── */}
      {totalRevenue > 0 && (
        <div style={{ display: 'flex', gap: 20, marginTop: 10, justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-3)' }}>
            <div style={{ width: 16, height: 2, background: '#2563eb', borderRadius: 1 }} />
            Ganancia total empresa
          </div>
          {selectedProduct && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-3)' }}>
              <div style={{ width: 16, height: 0, borderTop: '2px dashed #16a34a' }} />
              {selectedName}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
