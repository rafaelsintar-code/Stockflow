import { useState, useEffect, useCallback } from 'react';
import {
  createOrder, getOrders, getOrder, getProducts,
  updateOrderStatus,
  extractProducts, extractOrder, extractOrders, extractOrdersTotal,
} from '../api';
import { useAuth } from '../AuthContext';
import {
  Plus, X, ShoppingCart, Eye, Trash2,
  CheckCircle, XCircle, Clock, Package,
  ArrowUpDown, ChevronLeft, ChevronRight, RefreshCw, AlertTriangle,
} from 'lucide-react';

const STATUS_BADGE = {
  PENDING:    <span className="badge badge-yellow"><Clock size={10} /> Pendiente</span>,
  DISPATCHED: <span className="badge badge-green"><CheckCircle size={10} /> Despachado</span>,
  CANCELLED:  <span className="badge badge-red"><XCircle size={10} /> Cancelado</span>,
};

// ─── Modal: Crear pedido ──────────────────────────────────────────────────
function CreateOrderModal({ onClose, onCreated }) {
  const [products, setProducts]   = useState([]);
  const [allLoaded, setAllLoaded] = useState(false);
  const [items, setItems]         = useState([{ productId: '', quantity: 1 }]);
  const [loading, setLoading]     = useState(false);
  const [loadingProd, setLoadingProd] = useState(true);
  const [error, setError]         = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      setLoadingProd(true);
      try {
        const first = await getProducts({ limit: 100, page: 1 });
        const total = first?.data?.data?.pagination?.total ?? 0;
        let all = first?.data?.data?.products ?? [];

        if (total > 100) {
          const pages = Math.min(Math.ceil(total / 100), 10);
          const extras = await Promise.all(
            Array.from({ length: pages - 1 }, (_, i) =>
              getProducts({ limit: 100, page: i + 2 })
            )
          );
          extras.forEach(r => { all = all.concat(r?.data?.data?.products ?? []); });
        }

        if (!cancelled) {
          setProducts(all.filter(p => p.stock > 0));
          setAllLoaded(true);
        }
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) setLoadingProd(false);
      }
    }
    loadAll();
    return () => { cancelled = true; };
  }, []);

  const addItem    = () => setItems(i => [...i, { productId: '', quantity: 1 }]);
  const removeItem = idx => setItems(i => i.filter((_, j) => j !== idx));
  const setField   = (idx, key, val) =>
    setItems(prev => prev.map((it, j) => j !== idx ? it : {
      ...it,
      [key]: key === 'quantity' ? Number(val) : val,
    }));

  const usedIds = new Set(items.map(i => i.productId).filter(Boolean));

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    const valid = items.filter(i => i.productId && i.quantity > 0);
    if (!valid.length) { setError('Agrega al menos un producto.'); return; }
    setLoading(true);
    try {
      await createOrder({
        items: valid.map(i => ({ productId: Number(i.productId), quantity: i.quantity })),
      });
      onCreated();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Error al crear el pedido.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <span className="modal-title">Nuevo pedido</span>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}
            <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 8 }}>
              Selecciona productos y cantidades. El stock se descuenta automáticamente.
              {loadingProd && <span style={{ marginLeft: 6 }}><span className="spinner" style={{ width: 10, height: 10, display: 'inline-block' }} /> Cargando catálogo…</span>}
              {allLoaded && <span style={{ marginLeft: 6, color: 'var(--green)', fontSize: 11 }}>✓ {products.length} productos disponibles</span>}
            </p>
            {items.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'flex-start' }}>
                <select
                  className="form-select"
                  value={item.productId}
                  onChange={e => setField(idx, 'productId', e.target.value)}
                  required
                  style={{ flex: 1 }}
                  disabled={loadingProd}
                >
                  <option value="">Seleccionar producto…</option>
                  {products
                    .filter(p => !usedIds.has(String(p.id)) || String(p.id) === item.productId)
                    .map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} — stock: {p.stock} — ${Number(p.price).toFixed(2)}
                      </option>
                    ))}
                </select>
                <input
                  className="form-input"
                  type="number"
                  min="1"
                  value={item.quantity}
                  onChange={e => setField(idx, 'quantity', e.target.value)}
                  required
                  style={{ width: 80 }}
                />
                {items.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => removeItem(idx)}
                    style={{ color: 'var(--red)', padding: '8px' }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>
              <Plus size={13} /> Agregar producto
            </button>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={loading || loadingProd}>
              {loading
                ? <span className="spinner" style={{ borderTopColor: 'white' }} />
                : <ShoppingCart size={14} />}
              Crear pedido
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Confirmar despacho ────────────────────────────────────────────
function DispatchConfirmModal({ orderId, onClose, onConfirm }) {
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleConfirm = async () => {
    setLoading(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(err.response?.data?.message || 'Error al despachar el pedido.');
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <span className="modal-title">Confirmar despacho</span>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 14px', background: 'var(--accent-soft)', border: '1px solid rgba(37,99,235,.25)', borderRadius: 'var(--radius)' }}>
            <AlertTriangle size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 1 }} />
            <p style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.6 }}>
              ¿Confirmar el despacho del pedido <strong>#{orderId}</strong>?
              <br />
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>
                Esta acción es <strong>irreversible</strong>. El pedido pasará a estado DISPATCHED y no podrá modificarse.
              </span>
            </p>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleConfirm} disabled={loading}>
            {loading
              ? <span className="spinner" style={{ borderTopColor: 'white' }} />
              : <CheckCircle size={14} />}
            Despachar pedido
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Modal: Detalle de pedido ─────────────────────────────────────────────
function OrderDetailModal({ orderId, onClose, onRefresh, isAdmin }) {
  const [order, setOrder]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError]       = useState('');
  const [showDispatchConfirm, setShowDispatchConfirm] = useState(false);

  const fetchOrder = useCallback(() => {
    setLoading(true);
    getOrder(orderId)
      .then(r => setOrder(extractOrder(r)))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [orderId]);

  useEffect(() => { fetchOrder(); }, [fetchOrder]);

  const changeStatus = async status => {
    setUpdating(true); setError('');
    try {
      await updateOrderStatus(orderId, status);
      fetchOrder();
      onRefresh();
      setShowDispatchConfirm(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Error al actualizar el estado.');
      throw err;
    } finally {
      setUpdating(false);
    }
  };

  const total = (order?.items || []).reduce((s, i) => s + Number(i.priceAtOrder) * i.quantity, 0);

  return (
    <>
      <div className="modal-overlay" onClick={e => e.target === e.currentTarget && !showDispatchConfirm && onClose()}>
        <div className="modal" style={{ maxWidth: 560 }}>
          <div className="modal-header">
            <span className="modal-title">Pedido #{orderId}</span>
            <button className="modal-close" onClick={onClose}><X size={18} /></button>
          </div>
          <div className="modal-body">
            {loading
              ? <div className="loading-wrap"><div className="spinner" /></div>
              : !order
              ? <p style={{ color: 'var(--text-3)' }}>No se pudo cargar el pedido.</p>
              : (
                <>
                  {error && <div className="alert alert-error">{error}</div>}
                  <div style={{ display: 'flex', gap: 24, marginBottom: 16, padding: '12px 14px', background: 'var(--bg)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>Estado</div>
                      <div style={{ marginTop: 4 }}>{STATUS_BADGE[order.status] || order.status}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>Operador</div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{order.operator?.email || '—'}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>Fecha</div>
                      <div style={{ fontSize: 12, marginTop: 4 }}>
                        {order.createdAt
                          ? new Date(order.createdAt).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' })
                          : '—'}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                    {(order.items || []).map(item => (
                      <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: 'var(--bg)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
                        <Package size={14} color="var(--accent)" />
                        <span style={{ flex: 1, fontWeight: 600, fontSize: 13 }}>{item.product?.name || `Producto #${item.productId}`}</span>
                        <span style={{ fontSize: 12, color: 'var(--text-3)' }}>× {item.quantity}</span>
                        <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: 13 }}>
                          ${(Number(item.priceAtOrder) * item.quantity).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                    <span style={{ fontWeight: 700, fontSize: 16 }}>Total: ${total.toFixed(2)}</span>
                  </div>
                  {isAdmin && order.status === 'PENDING' && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                      {/* FIX: despachar abre modal de confirmación en lugar de ejecutar directo */}
                      <button
                        className="btn btn-primary"
                        style={{ flex: 1, justifyContent: 'center' }}
                        disabled={updating}
                        onClick={() => setShowDispatchConfirm(true)}
                      >
                        <CheckCircle size={14} /> Despachar
                      </button>
                      <button
                        className="btn btn-danger"
                        style={{ flex: 1, justifyContent: 'center' }}
                        disabled={updating}
                        onClick={() => changeStatus('CANCELLED')}
                      >
                        <XCircle size={14} /> Cancelar pedido
                      </button>
                    </div>
                  )}
                </>
              )
            }
          </div>
        </div>
      </div>

      {showDispatchConfirm && (
        <DispatchConfirmModal
          orderId={orderId}
          onClose={() => setShowDispatchConfirm(false)}
          onConfirm={() => changeStatus('DISPATCHED')}
        />
      )}
    </>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────
const SORT_OPTIONS = [
  { value: 'date_desc', label: 'Fecha (más reciente)' },
  { value: 'date_asc',  label: 'Fecha (más antigua)'  },
  { value: 'status',    label: 'Estado'                },
];

const STATUS_FILTER = [
  { value: '',           label: 'Todos'       },
  { value: 'PENDING',    label: 'Pendientes'  },
  { value: 'DISPATCHED', label: 'Despachados' },
  { value: 'CANCELLED',  label: 'Cancelados'  },
];

const LIMIT = 20;

export default function Orders() {
  const { isAdmin } = useAuth();

  const [orders, setOrders]   = useState([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage]       = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [sortKey, setSortKey] = useState('date_desc');
  const [modal, setModal]     = useState(null);

  // Ordenamiento cliente solo para status (campo no calculado)
  const sortedOrders = [...orders].sort((a, b) => {
    if (sortKey === 'status') return (a.status || '').localeCompare(b.status || '');
    return 0; // date_desc/asc viene ordenado del servidor
  });

  const loadOrders = useCallback(async (p = page) => {
    setLoading(true);
    try {
      const params = { page: p, limit: LIMIT };
      if (statusFilter) params.status = statusFilter;
      const res = await getOrders(params);
      setOrders(extractOrders(res));
      setTotal(extractOrdersTotal(res));
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => { loadOrders(); }, [loadOrders]);
  useEffect(() => { setPage(1); }, [statusFilter]);

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const handleCreated = () => {
    setModal(null);
    setPage(1);
    loadOrders(1);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pedidos</h1>
          <p className="page-subtitle">Gestión de despacho y órdenes</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>
          <Plus size={15} /> Nuevo pedido
        </button>
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="card-title">Historial de pedidos</span>

              <div style={{ display: 'flex', gap: 4 }}>
                {STATUS_FILTER.map(f => (
                  <button
                    key={f.value}
                    onClick={() => setStatusFilter(f.value)}
                    className={statusFilter === f.value ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                    style={{ fontSize: 11, padding: '5px 10px' }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="sort-wrap">
                <ArrowUpDown size={13} style={{ color: 'var(--text-3)', flexShrink: 0 }} />
                <select
                  className="form-select"
                  value={sortKey}
                  onChange={e => setSortKey(e.target.value)}
                  style={{ width: 200 }}
                >
                  {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{total} pedido{total !== 1 ? 's' : ''}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => loadOrders()} title="Actualizar">
                <RefreshCw size={13} />
              </button>
            </div>
          </div>

          {loading
            ? <div className="loading-wrap"><div className="spinner" /> Cargando…</div>
            : orders.length === 0
            ? (
              <div className="empty-state">
                <ShoppingCart size={40} />
                <p>{statusFilter ? 'No hay pedidos con ese estado' : 'No hay pedidos registrados aún'}</p>
                {!statusFilter && (
                  <button className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>
                    <Plus size={14} /> Crear primer pedido
                  </button>
                )}
              </div>
            )
            : (
              <>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Operador</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Estado</th>
                        <th>Fecha</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedOrders.map(order => {
                        const orderTotal = (order.items || []).reduce(
                          (s, i) => s + Number(i.priceAtOrder) * i.quantity, 0
                        );
                        return (
                          <tr key={order.id}>
                            <td style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--text-3)' }}>
                              #{order.id}
                            </td>
                            <td style={{ fontSize: 12 }}>{order.operator?.email || '—'}</td>
                            <td style={{ color: 'var(--text-3)', fontSize: 13 }}>
                              {(order.items || []).length} producto{(order.items || []).length !== 1 ? 's' : ''}
                            </td>
                            <td style={{ fontFamily: 'var(--mono)', fontWeight: 600 }}>
                              ${orderTotal.toFixed(2)}
                            </td>
                            <td>{STATUS_BADGE[order.status] || order.status}</td>
                            <td style={{ fontSize: 12, color: 'var(--text-3)' }}>
                              {order.createdAt
                                ? new Date(order.createdAt).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' })
                                : '—'}
                            </td>
                            <td>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setModal({ type: 'detail', orderId: order.id })}
                              >
                                <Eye size={13} /> Ver
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="pagination">
                    <span className="page-info">
                      Página {page} de {totalPages} — {total} pedido{total !== 1 ? 's' : ''}
                    </span>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setPage(p => p - 1)}
                      disabled={page === 1}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)', minWidth: 24, textAlign: 'center' }}>
                      {page}
                    </span>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setPage(p => p + 1)}
                      disabled={page >= totalPages}
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </>
            )
          }
        </div>
      </div>

      {modal?.type === 'create' && (
        <CreateOrderModal onClose={() => setModal(null)} onCreated={handleCreated} />
      )}
      {modal?.type === 'detail' && (
        <OrderDetailModal
          orderId={modal.orderId}
          isAdmin={isAdmin}
          onClose={() => setModal(null)}
          onRefresh={() => loadOrders()}
        />
      )}
    </>
  );
}
