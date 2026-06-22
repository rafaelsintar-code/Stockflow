import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { login } from '../api';
import { LogIn, Eye, EyeOff } from 'lucide-react';

const MAX_ATTEMPTS  = 5;
const COOLDOWN_MS   = 30_000; // 30 segundos
const LS_ATTEMPTS   = 'sf_login_attempts';
const LS_COOLDOWN   = 'sf_login_cooldown';

function getAttempts()   { return parseInt(localStorage.getItem(LS_ATTEMPTS)  || '0', 10); }
function getCooldownEnd() { return parseInt(localStorage.getItem(LS_COOLDOWN)  || '0', 10); }
function setAttempts(n)  { localStorage.setItem(LS_ATTEMPTS, String(n)); }
function setCooldownEnd(ts) { localStorage.setItem(LS_COOLDOWN, String(ts)); }
function resetAttempts() { localStorage.removeItem(LS_ATTEMPTS); localStorage.removeItem(LS_COOLDOWN); }

export default function Login() {
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const isBlocked = () => {
    const end = getCooldownEnd();
    if (!end) return false;
    if (Date.now() < end) return true;
    resetAttempts();
    return false;
  };

  const remainingMs = () => {
    const end = getCooldownEnd();
    return end ? Math.max(0, end - Date.now()) : 0;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');

    if (isBlocked()) {
      const secs = Math.ceil(remainingMs() / 1000);
      setError(`Demasiados intentos. Espera ${secs} segundo${secs !== 1 ? 's' : ''} e intenta de nuevo.`);
      return;
    }

    setLoading(true);
    try {
      const res  = await login({ email: email.trim().toLowerCase(), password });
      const data = res?.data?.data;

      if (!data?.token || !data?.user) {
        throw new Error('Respuesta inesperada del servidor.');
      }

      resetAttempts();
      signIn(data.token, data.user);
      navigate('/', { replace: true });
    } catch (err) {
      const attempts = getAttempts() + 1;
      setAttempts(attempts);

      if (attempts >= MAX_ATTEMPTS) {
        const cooldownEnd = Date.now() + COOLDOWN_MS;
        setCooldownEnd(cooldownEnd);
        setError(`Demasiados intentos fallidos. Espera ${COOLDOWN_MS / 1000} segundos.`);
      } else {
        const msg = err.response?.data?.message || 'Credenciales inválidas.';
        const left = MAX_ATTEMPTS - attempts;
        setError(`${msg}${left <= 2 ? ` (${left} intento${left !== 1 ? 's' : ''} restante${left !== 1 ? 's' : ''})` : ''}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-panel">
        <div className="login-card">
          <div className="login-logo">
            <div className="login-logo-icon">SF</div>
            <div className="login-logo-text">
              <h1>StockFlow</h1>
              <p>Logistics Management</p>
            </div>
          </div>

          <h2 className="login-title">Iniciar sesión</h2>
          <p className="login-sub">Ingresa tus credenciales para continuar</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                className="form-input"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="usuario@empresa.com"
                required
                autoComplete="username"
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Contraseña</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="form-input"
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Tu contraseña"
                  required
                  autoComplete="current-password"
                  disabled={loading}
                  style={{ paddingRight: 40 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  style={{
                    position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)',
                    display: 'flex', padding: 2,
                  }}
                  tabIndex={-1}
                >
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || isBlocked()}
              style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
            >
              {loading
                ? <span className="spinner" style={{ borderTopColor: 'white' }} />
                : <LogIn size={15} />
              }
              {loading ? 'Verificando…' : 'Ingresar'}
            </button>
          </form>

          <div style={{ marginTop: 20, padding: '12px 14px', background: 'var(--surface-2)', borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--text-3)' }}>
            <strong style={{ display: 'block', marginBottom: 4, color: 'var(--text-2)' }}>Demo</strong>
            Admin: <code style={{ fontFamily: 'var(--mono)' }}>admin@stockflow.com</code> / <code style={{ fontFamily: 'var(--mono)' }}>Admin1234!</code><br />
            Operador: <code style={{ fontFamily: 'var(--mono)' }}>operator@stockflow.com</code> / <code style={{ fontFamily: 'var(--mono)' }}>Operator1234!</code>
          </div>
        </div>
      </div>
    </div>
  );
}
