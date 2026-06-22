import { useEffect, useState } from 'react';
import {
  getLowStock, getStockSummary, extractLowStock, extractStockSummary,
  getProducts, extractProducts, extractProductsTotal, getCategories, extractCategories,
} from '../api';
import { useAuth } from '../AuthContext';
import { Package, Tag, AlertTriangle, TrendingDown, TrendingUp, BarChart2, Activity } from 'lucide-react';
import RevenueChart from '../components/RevenueChart';

// ─── Donut Chart ──────────────────────────────────────────────────────────
function DonutChart({ data, size = 150, thickness = 22 }) {
  const r = (size - thickness) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const total = data.reduce((s, d) => s + d.value, 0);

  if (!total) {
    return (
      <svg width={size} height={size}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth={thickness} />
        <text x={cx} y={cy - 5} textAnchor="middle" fontSize="20" fontWeight="800" fill="var(--text-1)" fontFamily="var(--font)">0</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fontSize="9" fill="var(--text-3)" fontFamily="var(--font)" letterSpacing="0.05em">SIN DATOS</text>
      </svg>
    );
  }

  let cumPct = 0;
  const slices = data.map((d) => {
    const pct = d.value / total;
    const dash = pct * circ;
    const gap = circ - dash;
    const offsetVal = -(cumPct * circ) + circ * 0.25;
    cumPct += pct;
    return { ...d, dash, gap, offsetVal };
  });

  return (
    <svg width={size} height={size}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth={thickness} />
      {slices.map((s, i) => (
        <circle
          key={i}
          cx={cx} cy={cy} r={r}
          fill="none"
          stroke={s.color}
          strokeWidth={thickness - 2}
          strokeDasharray={`${s.dash - 2} ${s.gap + 2}`}
          strokeDashoffset={s.offsetVal}
          strokeLinecap="butt"
        />
      ))}
      <text x={cx} y={cy - 6} textAnchor="middle" fontSize="22" fontWeight="800" fill="var(--text-1)" fontFamily="var(--font)">{total}</text>
      <text x={cx} y={cy + 11} textAnchor="middle" fontSize="9" fill="var(--text-3)" fontFamily="var(--font)" fontWeight="600" letterSpacing="0.05em">TOTAL</text>
    </svg>
  );
}

// ─── Horizontal Bar Chart ─────────────────────────────────────────────────
function HBarChart({ data }) {
  if (!data.length) return <div style={{ color: 'var(--text-3)', fontSize: 13 }}>Sin datos</div>;
  const max = Math.max(...data.map(d => d.value), 1);
  const barH = 20;
  const gap = 9;
  const labelW = 120;
  const barMaxW = 240;
  const totalH = data.length * (barH + gap);

  return (
    <svg width="100%" viewBox={`0 0 ${labelW + barMaxW + 50} ${totalH}`} style={{ overflow: 'visible', display: 'block' }}>
      {data.map((d, i) => {
        const y = i * (barH + gap);
        const filled = Math.max((d.value / max) * barMaxW, 0);
        return (
          <g key={i}>
            <text
              x={labelW - 8} y={y + barH / 2 + 4}
              textAnchor="end" fontSize="11.5"
              fill="var(--text-2)"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {d.label.length > 15 ? d.label.slice(0, 14) + '…' : d.label}
            </text>
            <rect x={labelW} y={y} width={barMaxW} height={barH} rx={5} fill="var(--surface-2)" />
            <rect x={labelW} y={y} width={filled} height={barH} rx={5} fill={d.color || 'var(--accent)'} />
            <text
              x={labelW + filled + 6} y={y + barH / 2 + 4}
              fontSize="11" fill="var(--text-3)"
              fontFamily="'JetBrains Mono', monospace"
            >
              {d.value}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ─── Stock gauge (semicírculo) ────────────────────────────────────────────
function StockGauge({ pct, color }) {
  const r = 18, cx = 22, cy = 22, stroke = 4;
  const circ = Math.PI * r;
  const filled = Math.min(Math.max(pct, 0), 1) * circ;
  return (
    <svg width={44} height={26}>
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke="var(--border)" strokeWidth={stroke} strokeLinecap="round" />
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${filled} ${circ}`} />
    </svg>
  );
}

const CAT_COLORS = ['#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#0891b2', '#be185d', '#ca8a04', '#64748b'];

export default function Dashboard() {
  const { isAdmin, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [kpi, setKpi] = useState({ products: 0, categories: 0, lowStockCount: 0, inStockPct: 0 });
  const [lowStock, setLowStock] = useState([]);
  const [catData, setCatData] = useState([]);
  const [stockDist, setStockDist] = useState([]);
  const [topValue, setTopValue] = useState([]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (isAdmin) {
          // FIX: el Dashboard ahora usa el endpoint de agregación /reports/stock-summary
          // en lugar de paginar y transferir todos los productos al cliente.
          // Esto es O(1) en red en vez de O(n productos / 100) requests.
          const [summaryRes, lsRes] = await Promise.all([
            getStockSummary(),
            getLowStock(),
          ]);

          const summary = extractStockSummary(summaryRes);
          const lsData  = extractLowStock(lsRes);

          if (summary) {
            const catArr = (summary.catSummary || [])
              .sort((a, b) => b.count - a.count)
              .slice(0, 8)
              .map((c, i) => ({ label: c.categoryName, value: c.count, color: CAT_COLORS[i] }));
            setCatData(catArr);

            const topStock = (summary.topByStock || []).map((p, i) => ({
              label: p.name,
              value: p.stock,
              color: p.stock <= p.minStock ? '#ea580c' : CAT_COLORS[i % CAT_COLORS.length],
            }));
            setStockDist(topStock);

            const topVal = (summary.topByValue || []).map((p, i) => ({
              label: p.name,
              value: p.val,
              color: CAT_COLORS[i % CAT_COLORS.length],
            }));
            setTopValue(topVal);

            setKpi({
              products:      summary.totalCount,
              categories:    (summary.catSummary || []).length,
              lowStockCount: lsData.length,
              inStockPct:    summary.inStockPct,
            });
          }

          setLowStock(lsData);
        } else {
          // OPERATORs: solo necesitan métricas básicas de productos
          // Se hace una sola petición paginada pequeña para obtener el total
          const [prodRes, catRes] = await Promise.all([
            getProducts({ limit: 1, page: 1 }),
            getCategories(),
          ]);
          const total = extractProductsTotal(prodRes);
          const cats  = extractCategories(catRes);

          // Para las gráficas del OPERATOR solo cargamos la primera página
          const firstPage = await getProducts({ limit: 100, page: 1 });
          const products  = extractProducts(firstPage);

          const inStock    = products.filter(p => p.stock > 0).length;
          const sampleSize = products.length || 1;

          const catMap = {};
          products.forEach(p => {
            const name = p.category?.name || 'Sin categoría';
            catMap[name] = (catMap[name] || 0) + 1;
          });
          const catArr = Object.entries(catMap)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([label, value], i) => ({ label, value, color: CAT_COLORS[i] }));
          setCatData(catArr);

          const sorted = [...products].sort((a, b) => b.stock - a.stock).slice(0, 8);
          setStockDist(sorted.map((p, i) => ({
            label: p.name,
            value: p.stock,
            color: p.stock <= p.minStock ? '#ea580c' : CAT_COLORS[i % CAT_COLORS.length],
          })));

          const byVal = [...products]
            .map(p => ({ ...p, val: Number(p.price) * (p.stock || 0) }))
            .sort((a, b) => b.val - a.val)
            .slice(0, 8);
          setTopValue(byVal.map((p, i) => ({
            label: p.name,
            value: p.val,
            color: CAT_COLORS[i % CAT_COLORS.length],
          })));

          setKpi({
            products:      total,
            categories:    cats.length,
            lowStockCount: 0,
            inStockPct:    Math.round((inStock / sampleSize) * 100),
          });
        }
      } catch (e) {
        console.error('[Dashboard] Error al cargar datos:', e?.response?.data || e?.message || e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isAdmin]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 18 ? 'Buenas tardes' : 'Buenas noches';
  const today = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 12, color: 'var(--text-3)', fontSize: 13 }}>
        <div className="spinner" style={{ width: 28, height: 28 }} />
        Cargando dashboard...
      </div>
    );
  }

  const catTotal = catData.reduce((s, d) => s + d.value, 0);

  return (
    <>
      {/* ─── Header ─── */}
      <div className="page-header" style={{ paddingBottom: 20 }}>
        <div>
          <h1 className="page-title" style={{ fontSize: 20 }}>
            {greeting}, <span style={{ color: 'var(--accent)' }}>{user?.email?.split('@')[0]}</span>
          </h1>
          <p className="page-subtitle" style={{ textTransform: 'capitalize' }}>{today}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 14px', background: 'var(--accent-soft)', border: '1px solid rgba(37,99,235,.3)', borderRadius: 'var(--radius)', fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>
          <Activity size={13} /> En línea
        </div>
      </div>

      <div className="page-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* ─── KPI Row ─── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 14 }}>

          <div className="dash-kpi">
            <div className="dash-kpi-top">
              <div className="dash-kpi-icon" style={{ background: 'var(--accent-soft)' }}><Package size={16} color="var(--accent)" /></div>
            </div>
            <div className="dash-kpi-value">{kpi.products}</div>
            <div className="dash-kpi-label">Productos en inventario</div>
            <div className="dash-kpi-sub" style={{ color: 'var(--accent)' }}>
              <TrendingUp size={11} /> {kpi.inStockPct}% con stock disponible
            </div>
          </div>

          <div className="dash-kpi">
            <div className="dash-kpi-top">
              <div className="dash-kpi-icon" style={{ background: 'var(--green-soft)' }}><Tag size={16} color="var(--green)" /></div>
            </div>
            <div className="dash-kpi-value">{kpi.categories}</div>
            <div className="dash-kpi-label">Categorías activas</div>
            <div className="dash-kpi-sub" style={{ color: 'var(--green)' }}>
              {catData[0] ? `Mayor: ${catData[0].label} (${catData[0].value})` : 'Sin productos cargados'}
            </div>
          </div>

          <div className="dash-kpi">
            <div className="dash-kpi-top">
              <div className="dash-kpi-icon" style={{ background: kpi.inStockPct >= 80 ? 'var(--green-soft)' : 'var(--orange-soft)' }}>
                <BarChart2 size={16} color={kpi.inStockPct >= 80 ? 'var(--green)' : 'var(--orange)'} />
              </div>
              <StockGauge pct={kpi.inStockPct / 100} color={kpi.inStockPct >= 80 ? 'var(--green)' : 'var(--orange)'} />
            </div>
            <div className="dash-kpi-value">{kpi.inStockPct}%</div>
            <div className="dash-kpi-label">Disponibilidad de stock</div>
            <div className="dash-kpi-sub" style={{ color: kpi.inStockPct >= 80 ? 'var(--green)' : 'var(--orange)' }}>
              {kpi.inStockPct >= 80 ? 'Inventario saludable' : kpi.inStockPct > 0 ? 'Requiere atención' : 'Sin stock cargado'}
            </div>
          </div>

          {isAdmin && (
            <div className="dash-kpi" style={{ borderColor: kpi.lowStockCount > 0 ? 'var(--orange)' : 'var(--border)' }}>
              <div className="dash-kpi-top">
                <div className="dash-kpi-icon" style={{ background: 'var(--orange-soft)' }}><AlertTriangle size={16} color="var(--orange)" /></div>
              </div>
              <div className="dash-kpi-value" style={{ color: kpi.lowStockCount > 0 ? 'var(--orange)' : 'var(--text-1)' }}>
                {kpi.lowStockCount}
              </div>
              <div className="dash-kpi-label">Alertas de bajo stock</div>
              <div className="dash-kpi-sub" style={{ color: kpi.lowStockCount > 0 ? 'var(--orange)' : 'var(--green)' }}>
                {kpi.lowStockCount > 0 ? `${kpi.lowStockCount} producto${kpi.lowStockCount > 1 ? 's' : ''} por reabastecer` : 'Sin alertas activas'}
              </div>
            </div>
          )}
        </div>

        {/* ─── Gráfica de Ganancias (solo admin) ─── */}
        {isAdmin && <RevenueChart />}

        {/* ─── Fila de gráficas ─── */}
        <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 16 }}>

          {/* Donut – categorías */}
          <div className="card" style={{ padding: '20px 24px' }}>
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-1)' }}>Productos por categoría</div>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
                {catTotal} productos en {catData.length} categoría{catData.length !== 1 ? 's' : ''}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <div style={{ flexShrink: 0 }}>
                <DonutChart data={catData} size={150} thickness={22} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0, flex: 1 }}>
                {catData.length === 0 ? (
                  <p style={{ fontSize: 12, color: 'var(--text-3)' }}>Sin categorías con productos</p>
                ) : catData.map((d, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: d.color, flexShrink: 0 }} />
                    <div style={{ fontSize: 12, color: 'var(--text-2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-1)', fontFamily: 'var(--mono)' }}>{d.value}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-3)', width: 28, textAlign: 'right' }}>
                      {catTotal > 0 ? Math.round(d.value / catTotal * 100) : 0}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Barras – top por stock */}
          <div className="card" style={{ padding: '20px 24px' }}>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-1)' }}>Top productos por stock disponible</div>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>Las 8 referencias con mayor cantidad en inventario</div>
            </div>
            <HBarChart data={stockDist} />
          </div>
        </div>

        {/* ─── Fila inferior ─── */}
        <div style={{ display: 'grid', gridTemplateColumns: isAdmin ? '1fr 1fr' : '1fr', gap: 16 }}>

          {/* Top por valor */}
          <div className="card" style={{ padding: '20px 24px' }}>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-1)' }}>Mayor valor en inventario</div>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>Precio × stock — top 8 referencias</div>
            </div>
            {topValue.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-3)' }}>Sin datos</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {topValue.map((p, i) => {
                  const maxVal = topValue[0]?.value || 1;
                  const pct = (p.value / maxVal) * 100;
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 18, height: 18, borderRadius: 4, background: p.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <span style={{ fontSize: 9, fontWeight: 800, color: 'white' }}>{i + 1}</span>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '62%' }}>{p.label}</span>
                          <span style={{ fontSize: 11, fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--text-1)', flexShrink: 0 }}>
                            ${p.value.toLocaleString('es', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </span>
                        </div>
                        <div style={{ height: 5, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: p.color, borderRadius: 3 }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Alertas bajo stock – solo admin */}
          {isAdmin && (
            <div className="card">
              <div className="card-header">
                <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <TrendingDown size={14} color="var(--orange)" />
                  Alertas de stock crítico
                </span>
                <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 10px', borderRadius: 20, color: kpi.lowStockCount > 0 ? 'var(--orange)' : 'var(--green)', background: kpi.lowStockCount > 0 ? 'var(--orange-soft)' : 'var(--green-soft)' }}>
                  {kpi.lowStockCount} alerta{kpi.lowStockCount !== 1 ? 's' : ''}
                </span>
              </div>
              {lowStock.length === 0 ? (
                <div className="empty-state" style={{ padding: '32px 20px' }}>
                  <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--green-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                    <Activity size={20} color="var(--green)" />
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--green)', fontWeight: 600 }}>Todo el inventario está saludable</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Categoría</th>
                        <th style={{ textAlign: 'center' }}>Stock</th>
                        <th style={{ textAlign: 'center' }}>Mín.</th>
                        <th style={{ textAlign: 'center' }}>Déficit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lowStock.slice(0, 8).map(p => {
                        const deficit = Math.max(p.minStock - p.stock, 0);
                        const pct = p.minStock > 0 ? Math.round((p.stock / p.minStock) * 100) : 0;
                        return (
                          <tr key={p.id}>
                            <td>
                              <div style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>{p.sku}</div>
                            </td>
                            <td style={{ fontSize: 12, color: 'var(--text-3)' }}>{p.category?.name || '—'}</td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                                <span className={`badge ${p.stock === 0 ? 'badge-red' : 'badge-orange'}`}>{p.stock}</span>
                                <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--surface-2)', overflow: 'hidden' }}>
                                  <div style={{ height: '100%', width: `${Math.min(pct, 100)}%`, background: p.stock === 0 ? 'var(--red)' : 'var(--orange)', borderRadius: 2 }} />
                                </div>
                              </div>
                            </td>
                            <td style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-3)' }}>{p.minStock}</td>
                            <td style={{ textAlign: 'center' }}>
                              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--red)', fontFamily: 'var(--mono)' }}>−{deficit}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </>
  );
}
