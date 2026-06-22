import { useEffect, useState, useCallback } from 'react';
import { getCategories, createCategory, updateCategory, deleteCategory, extractCategories } from '../api';
import { useAuth } from '../AuthContext';
import { Plus, Pencil, Trash2, Tag, X, ChevronLeft, ChevronRight } from 'lucide-react';

function CategoryModal({ category, onClose, onSave }) {
  const isEdit = !!category;
  const [name, setName] = useState(category?.name || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isEdit) await updateCategory(category.id, { name });
      else await createCategory({ name });
      onSave();
    } catch (err) {
      setError(err.response?.data?.message || 'Error al guardar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <span className="modal-title">{isEdit ? 'Editar categoría' : 'Nueva categoría'}</span>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label">Nombre <span>*</span></label>
              <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Electrónica" required autoFocus />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading && <span className="spinner" style={{ borderTopColor: 'white' }} />}
              {isEdit ? 'Guardar cambios' : 'Crear categoría'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteModal({ category, onClose, onConfirm }) {
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleConfirm = async () => {
    setLoading(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(err.response?.data?.message || 'Error al eliminar la categoría.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <span className="modal-title">Eliminar categoría</span>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>
            ¿Eliminar la categoría <strong>{category.name}</strong>? Si tiene productos asociados la operación fallará.
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-danger" onClick={handleConfirm} disabled={loading}>
            {loading ? <span className="spinner" style={{ borderTopColor: 'var(--red)' }} /> : <Trash2 size={14} />}
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}

const LIMIT = 12;

export default function Categories() {
  const { isAdmin } = useAuth();
  const [categories, setCategories] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getCategories();
      // Sort by id ascending
      const sorted = [...extractCategories(res)].sort((a, b) => a.id - b.id);
      setAllCategories(sorted);
    } catch {
      setAllCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Paginate
  useEffect(() => {
    setCategories(allCategories.slice((page - 1) * LIMIT, page * LIMIT));
  }, [allCategories, page]);

  const totalPages = Math.max(1, Math.ceil(allCategories.length / LIMIT));

  const handleSave = () => { setModal(null); load(); };
  const handleDelete = async () => {
    try {
      await deleteCategory(modal.category.id);
      setModal(null);
      load();
    } catch (err) {
      throw err;
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Categorías</h1>
          <p className="page-subtitle">Organización del catálogo de productos</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>
            <Plus size={15} /> Nueva categoría
          </button>
        )}
      </div>

      <div className="page-body">
        <div className="card">
          {loading ? (
            <div className="loading-wrap"><div className="spinner" /> Cargando...</div>
          ) : allCategories.length === 0 ? (
            <div className="empty-state">
              <Tag size={40} />
              <p>No hay categorías aún</p>
              {isAdmin && (
                <button className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>
                  <Plus size={14} /> Crear primera categoría
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Nombre</th>
                      <th>Creada</th>
                      {isAdmin && <th>Acciones</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map(c => (
                      <tr key={c.id}>
                        <td style={{ color: 'var(--text-3)', fontFamily: 'var(--mono)', fontSize: 12 }}>{c.id}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ width: 28, height: 28, borderRadius: 6, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Tag size={13} color="var(--accent)" />
                            </div>
                            <span style={{ fontWeight: 600 }}>{c.name}</span>
                          </div>
                        </td>
                        <td style={{ color: 'var(--text-3)', fontSize: 12 }}>
                          {c.createdAt ? new Date(c.createdAt).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                        </td>
                        {isAdmin && (
                          <td>
                            <div className="table-actions">
                              <button className="btn btn-ghost btn-sm" onClick={() => setModal({ type: 'edit', category: c })}>
                                <Pencil size={13} />
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={() => setModal({ type: 'delete', category: c })} style={{ color: 'var(--red)' }}>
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
                  <span className="page-info">Página {page} de {totalPages} — {allCategories.length} categoría{allCategories.length !== 1 ? 's' : ''}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => setPage(p => p - 1)} disabled={page === 1}><ChevronLeft size={14} /></button>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)', minWidth: 24, textAlign: 'center' }}>{page}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages}><ChevronRight size={14} /></button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {modal?.type === 'create' && <CategoryModal onClose={() => setModal(null)} onSave={handleSave} />}
      {modal?.type === 'edit'   && <CategoryModal category={modal.category} onClose={() => setModal(null)} onSave={handleSave} />}
      {modal?.type === 'delete' && <DeleteModal   category={modal.category} onClose={() => setModal(null)} onConfirm={handleDelete} />}
    </>
  );
}
