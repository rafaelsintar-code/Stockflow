import { useState, useEffect, useCallback } from 'react';
import {
  getProducts, createProduct, updateProduct, deleteProduct, getCategories,
  extractProducts, extractProductsTotal, extractCategories,
} from '../api';
import { useAuth } from '../AuthContext';
import {
  Plus, X, Search, Package, Pencil, Trash2,
  AlertTriangle, ChevronLeft, ChevronRight, ArrowUpDown,
} from 'lucide-react';

const LIMIT = 20;

// ─── Modal: Crear / Editar producto ──────────────────────────────────────
function ProductModal({ initial, categories, onClose, onSaved }) {
  const isEdit = Boolean(initial);
  const [form, setForm] = useState({
    name:       initial?.name       ?? '',
    sku:        initial?.sku        ?? '',
    stock:      initial?.stock      ?? 0,
    minStock:   initial?.minStock   ?? 0,
    price:      initial?.price      != null ? Number(initial.price) : '',
    categoryId: initial?.categoryId ?? '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const minStockWarning =
    form.minStock !== '' && form.stock !== '' &&
    Number(form.minStock) > Number(form.stock);

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');

    if (Number(form.minStock) > Number(form.stock)) {
      setError('El stock mínimo no puede ser mayor al stock actual.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name:       form.name.trim(),
        sku:        form.sku.trim().toUpperCase(),
        stock:      Number(form.stock),
        minStock:   Number(form.minStock),
        price:      Number(Number(form.price).toFixed(2)),
        categoryId: Number(form.categoryId),
      };
      if (isEdit) {
        await updateProduct(initial.id, payload);
      } else {
        await createProduct(payload);
      }
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Error al guardar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">{isEdit ? 'Editar producto' : 'Nuevo producto'}</span>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-group">
              <label className="form-label">Nombre <span>*</span></label>
              <input
                className="form-input"
                value={form.name}
                onChange={e => set('name', e.target.value)}
                placeholder="Ej. Laptop Dell Inspiron 15"
                required
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">SKU <span>*</span></label>
                <input
                  className="form-input"
                  value={form.sku}
                  onChange={e => set('sku', e.target.value.toUpperCase())}
                  placeholder="ELEC-001"
                  required
                  style={{ fontFamily: 'var(--mono)', fontSize: 13 }}
                  disabled={isEdit}
                  title={isEdit ? 'El SKU no se puede modificar después de creado' : ''}
                />
                {isEdit && (
                  <span style={{ fontSize: 11, color: 'var(--text-3)' }}>El SKU no puede modificarse</span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Categoría <span>*</span></label>
                <select
                  className="form-select"
                  value={form.categoryId}
                  onChange={e => set('categoryId', e.target.value)}
                  required
                >
                  <option value="">Seleccionar…</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Precio (USD) <span>*</span></label>
              <input
                className="form-input"
                type="number"
                min="0.01"
                step="0.01"
                value={form.price}
                onChange={e => set('price', e.target.value)}
                placeholder="0.00"
                required
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Stock actual <span>*</span></label>
                <input
                  className="form-input"
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={e => set('stock', e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Stock mínimo <span>*</span></label>
                <input
                  className={`form-input ${minStockWarning ? 'form-input-warn' : ''}`}
                  type="number"
                  min="0"
                  value={form.minStock}
                  onChange={e => set('minStock', e.target.value)}
                  required
                  style={minStockWarning ? { borderColor: 'var(--orange)' } : {}}
                />
                {minStockWarning && (
                  <span style={{ fontSize: 11, color: 'var(--orange)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
                    <AlertTriangle size={11} />
                    El stock mínimo no puede superar el stock actual ({form.stock})
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || minStockWarning}
            >
              {loading
                ? <span className="spinner" style={{ borderTopColor: 'white' }} />
                : isEdit ? <Pencil size={14} /> : <Plus size={14} />}
              {isEdit ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Confirmar eliminación ─────────────────────────────────────────
function DeleteModal({ product, onClose, onDeleted }) {
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleDelete = async () => {
    setLoading(true); setError('');
    try {
      await deleteProduct(product.id);
      onDeleted();
    } catch (err) {
      setError(err.response?.data?.message || 'No se pudo eliminar el producto.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <span className="modal-title">Eliminar producto</span>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <p style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.6 }}>
            ¿Eliminar <strong>{product.name}</strong>?
            El producto quedará inactivo pero su historial de pedidos se conservará.
          </p>
          {product.stock > 0 && (
            <div style={{ display: 'flex', gap: 8, padding: '10px 14px', background: 'var(--orange-soft)', border: '1px solid rgba(234,88,12,.3)', borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--orange)', fontWeight: 500, marginTop: 4 }}>
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
              Este producto tiene {product.stock} unidades en stock. Asegúrate de ajustar el inventario físico.
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-danger" onClick={handleDelete} disabled={loading}>
            {loading ? <span className="spinner" /> : <Trash2 size={14} />}
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}

const SORT_OPTIONS = [
  { value: 'id_asc',    label: 'ID (asc)'     },
  { value: 'id_desc',   label: 'ID (desc)'    },
  { value: 'name_asc',  label: 'Nombre A→Z'   },
  { value: 'name_desc', label: 'Nombre Z→A'   },
  { value: 'price_asc', label: 'Precio ↑'     },
  { value: 'price_desc',label: 'Precio ↓'     },
  { value: 'stock_asc', label: 'Stock ↑'      },
  { value: 'stock_desc',label: 'Stock ↓'      },
];

export default function Products() {
  const { isAdmin } = useAuth();

  const [products, setProducts]     = useState([]);
  const [total, setTotal]           = useState(0);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading]       = useState(false);
  const [page, setPage]             = useState(1);
  const [search, setSearch]         = useState('');
  const [catFilter, setCatFilter]   = useState('');
  const [sort, setSort]             = useState('id_asc');
  const [modal, setModal]           = useState(null);

  const loadCategories = useCallback(() => {
    getCategories()
      .then(r => setCategories(extractCategories(r)))
      .catch(() => setCategories([]));
  }, []);

  const loadProducts = useCallback(async (p = page) => {
    setLoading(true);
    try {
      const params = { page: p, limit: LIMIT, sort };
      if (search)    params.search     = search;
      if (catFilter) params.categoryId = catFilter;
      const res = await getProducts(params);
      setProducts(extractProducts(res));
      setTotal(extractProductsTotal(res));
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, catFilter, sort]);

  useEffect(() => { loadCategories(); }, [loadCategories]);
  useEffect(() => { loadProducts(); },  [loadProducts]);
  useEffect(() => { setPage(1); }, [search, catFilter, sort]);

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  const handleSaved = () => {
    setModal(null);
    loadProducts(page);
  };

  const handleDeleted = () => {
    setModal(null);
    const newPage = products.length === 1 && page > 1 ? page - 1 : page;
    setPage(newPage);
    loadProducts(newPage);
  };

  const stockBadge = (stock, minStock) => {
    if (stock === 0)           return <span className="badge badge-red">Sin stock</span>;
    if (stock <= minStock)     return <span className="badge badge-orange">Bajo</span>;
    return                            <span className="badge badge-green">OK</span>;
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Productos</h1>
          <p className="page-subtitle">Catálogo e inventario</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>
            <Plus size={15} /> Nuevo producto
          </button>
        )}
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <div className="search-bar">
              <div className="search-input-wrap">
                <Search size={14} />
                <input
                  className="search-input"
                  placeholder="Buscar por nombre o SKU…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              <select
                className="form-select"
                value={catFilter}
                onChange={e => setCatFilter(e.target.value)}
                style={{ width: 160 }}
              >
                <option value="">Todas las categorías</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <div className="sort-wrap">
                <ArrowUpDown size={13} style={{ color: 'var(--text-3)', flexShrink: 0 }} />
                <select
                  className="form-select"
                  value={sort}
                  onChange={e => setSort(e.target.value)}
                  style={{ width: 150 }}
                >
                  {SORT_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <span style={{ fontSize: 12, color: 'var(--text-3)', flexShrink: 0 }}>
              {total} producto{total !== 1 ? 's' : ''}
            </span>
          </div>

          {loading
            ? <div className="loading-wrap"><div className="spinner" /> Cargando…</div>
            : products.length === 0
            ? (
              <div className="empty-state">
                <Package size={40} />
                <p>{search || catFilter ? 'Sin resultados para esa búsqueda' : 'No hay productos aún'}</p>
                {isAdmin && !search && !catFilter && (
                  <button className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>
                    <Plus size={14} /> Agregar primer producto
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
                        <th>Producto</th>
                        <th>SKU</th>
                        <th>Categoría</th>
                        <th style={{ textAlign: 'right' }}>Precio</th>
                        <th style={{ textAlign: 'center' }}>Stock</th>
                        <th style={{ textAlign: 'center' }}>Mín.</th>
                        <th style={{ textAlign: 'center' }}>Estado</th>
                        {isAdmin && <th></th>}
                      </tr>
                    </thead>
                    <tbody>
                      {products.map(p => (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</td>
                          <td><span className="sku">{p.sku}</span></td>
                          <td style={{ fontSize: 12, color: 'var(--text-3)' }}>{p.category?.name || '—'}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 600 }}>
                            ${Number(p.price).toFixed(2)}
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 700 }}>{p.stock}</td>
                          <td style={{ textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>{p.minStock}</td>
                          <td style={{ textAlign: 'center' }}>
                            {stockBadge(p.stock, p.minStock)}
                          </td>
                          {isAdmin && (
                            <td>
                              <div className="table-actions">
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => setModal({ type: 'edit', product: p })}
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  style={{ color: 'var(--red)' }}
                                  onClick={() => setModal({ type: 'delete', product: p })}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="pagination">
                    <span className="page-info">
                      Página {page} de {totalPages} — {total} productos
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
        <ProductModal
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal?.type === 'edit' && (
        <ProductModal
          initial={modal.product}
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal?.type === 'delete' && (
        <DeleteModal
          product={modal.product}
          onClose={() => setModal(null)}
          onDeleted={handleDeleted}
        />
      )}
    </>
  );
}
