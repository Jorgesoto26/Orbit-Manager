import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/context/ProjectContext';
import { useProjectAuth } from '@/context/ProjectAuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ShieldCheck, Lock, Mail, AlertCircle, ArrowLeft, Settings, Server } from 'lucide-react';

export function ProjectLogin() {
  const navigate = useNavigate();
  const { activeProject, selectProject, brandTheme } = useProject();
  const { signIn } = useProjectAuth();

  const [email, setEmail] = useState(activeProject?.defaultEmail || '');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setEmail(activeProject?.defaultEmail || '');
    setPassword('');
    setErrorMsg('');
  }, [activeProject?.id]);

  if (!activeProject) return null;

  const isConfigured = !!activeProject.supabaseUrl && !!activeProject.anonKey;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Por favor completa el correo y la contraseña.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    const res = await signIn(email.trim(), password.trim());
    if (!res.success) {
      setErrorMsg(res.error?.message || 'Error al iniciar sesión.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Top Back Action */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              selectProject(null);
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a Orbit Hub
          </button>

          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-indigo-400 transition-colors cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            Credenciales Supabase
          </button>
        </div>

        {/* Project Identity Header */}
        <div className="flex flex-col items-center text-center">
          {activeProject.logo || brandTheme.logo ? (
            <div
              className="w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center shadow-xl mb-3 bg-slate-900 border"
              style={{
                borderColor: brandTheme.border,
                boxShadow: `0 8px 24px ${brandTheme.glow}`,
              }}
            >
              <img
                src={activeProject.logo || brandTheme.logo}
                alt={activeProject.name}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-xl mb-3"
              style={{ backgroundColor: brandTheme.primary }}
            >
              <Server className="h-8 w-8" />
            </div>
          )}
          <h1 className="text-2xl font-black tracking-tight text-white">
            {activeProject.name} Manager
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-xs">
            {activeProject.tagline || 'Autenticación requerida por políticas RLS de Supabase'}
          </p>
        </div>

        {/* Login Card */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-xl p-6 sm:p-8 shadow-2xl">
          {!isConfigured ? (
            <div className="text-center space-y-4 py-4">
              <div className="h-12 w-12 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Faltan credenciales de Supabase</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Configura la URL y la Anon Key de <strong>{activeProject.name}</strong> para poder autenticarte.
                </p>
              </div>
              <Button variant="primary" size="sm" onClick={() => navigate('/settings')}>
                Configurar {activeProject.name}
              </Button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-5 text-[11px] font-semibold uppercase tracking-wider text-indigo-400 bg-indigo-500/10 border border-indigo-500/25 px-3 py-1.5 rounded-lg w-fit">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Superusuario Supabase</span>
              </div>

              {errorMsg && (
                <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-950/50 border border-red-800/80 p-3 text-xs text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Correo de Superusuario
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={activeProject.defaultEmail || 'admin@proyecto.com'}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full mt-2 font-semibold"
                  loading={loading}
                >
                  Ingresar a {activeProject.name}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
