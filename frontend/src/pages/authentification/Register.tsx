import { getApiErrorMessage } from '../../utils/apiError';
import React, { useState, useEffect } from 'react';
import BrandLogo from '../../components/BrandLogo';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { useRegisterMutation } from '../../state/apiService';
import { useSelector } from 'react-redux';
import { selectUser } from '../../state/slices/userSlice';

const Register: React.FC = () => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const [register, { isLoading, error, isSuccess }] = useRegisterMutation(); 
  const { isAuthenticated } = useSelector(selectUser);
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      const timer = setTimeout(() => navigate('/', { replace: true }), 1500);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated, navigate]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.firstName.trim()) newErrors.firstName = 'Prénom requis';
    if (!formData.lastName.trim()) newErrors.lastName = 'Nom requis';
    if (!formData.email.trim()) {
      newErrors.email = "Email requis";
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Format invalide";
    }
    if (!formData.password) {
      newErrors.password = 'Mot de passe requis';
    } else if (formData.password.length < 8 || formData.password.length > 128 ||
      !/[A-Z]/.test(formData.password) || !/\d/.test(formData.password) ||
      !Array.from(formData.password).some((char) => `!@#$%^&*()_+-=[]{};':"\\|,.<>/?`.includes(char))) {
      newErrors.password = '8 à 128 caractères, avec une majuscule, un chiffre et un caractère spécial';
    }
    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Les mots de passe diffèrent';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Ne pas inventer une acceptation de textes qui ne sont pas publiés.
    // Ce verrou d'interface ne remplace pas un contrôle côté serveur.
    const registrationAvailable = false;
    if (!registrationAvailable || !validateForm()) return;
    try {
      const { firstName, lastName, email, password } = formData;
      await register({ firstName, lastName, email, password }).unwrap();
    } catch {
      // L'erreur du service est affichée dans le formulaire.
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const getPasswordStrength = (password: string) => {
    if (!password) return { strength: 0, label: '', color: 'bg-gray-200' };
    if (password.length < 8) return { strength: 1, label: 'Faible', color: 'bg-red-400' };
    if (password.match(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)) return { strength: 3, label: 'Fort', color: 'bg-[#357A32]' };
    return { strength: 2, label: 'Moyen', color: 'bg-orange-400' };
  };

  const passwordStrength = getPasswordStrength(formData.password);

  return (
    <div className="min-h-screen bg-[#FDFCFB] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <BrandLogo className="mx-auto w-56 sm:w-64" />
        {/* CHANGÉ : text-gray-500 -> text-zinc-500 pour plus de clarté */}
        <p className="mt-2 text-sm text-zinc-500 uppercase tracking-[0.2em]">Rejoignez notre communauté</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-10 px-6 shadow-xl border border-gray-100 rounded-[2.5rem] sm:px-10">
          
          {error && (
            <div className="p-4 mb-6 bg-red-50 border-l-4 border-red-500 text-red-700 rounded-r-xl flex items-center animate-in fade-in zoom-in-95">
              <AlertCircle className="h-5 w-5 mr-3 shrink-0" />
              <span className="text-xs font-bold uppercase">{getApiErrorMessage(error, "Une erreur est survenue lors de l'inscription.")}</span>
            </div>
          )}

          {isSuccess && (
            <div className="p-4 mb-6 bg-green-50 border-l-4 border-[#357A32] text-[#357A32] rounded-r-xl flex items-center animate-bounce">
              <CheckCircle className="h-5 w-5 mr-3 shrink-0" />
              <span className="text-xs font-bold uppercase">Bienvenue ! Redirection...</span>
            </div>
          )}

          <p id="registration-suspended" role="status" className="mb-5 rounded-xl bg-amber-50 p-4 text-xs text-amber-900">
            La création de compte est suspendue dans cette version de l’interface : les textes juridiques ne sont pas encore disponibles. Les comptes existants restent accessibles.
          </p>
          <form onSubmit={handleSubmit}>
            <fieldset disabled aria-describedby="registration-suspended" className="space-y-5">
              <legend className="sr-only">Formulaire d’inscription indisponible</legend>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                {/* CHANGÉ : text-gray-400 -> text-slate-500 (Plus lisible sur blanc) */}
                <label htmlFor="register-firstName" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Prénom</label>
                <div className="relative">
                  <input id="register-firstName" name="firstName" type="text" value={formData.firstName} onChange={handleChange}
                    className={`w-full px-4 py-3 pl-10 border rounded-xl outline-none transition-all ${errors.firstName ? 'border-red-300 ring-1 ring-red-100' : 'border-gray-100 focus:border-[#357A32]'}`} 
                  />
                  <User className="h-4 w-4 text-gray-300 absolute left-3.5 top-3.5" />
                </div>
                {errors.firstName && <p role="alert" className="text-[10px] text-red-500">{errors.firstName}</p>}
              </div>
              <div className="space-y-1">
                {/* CHANGÉ : text-gray-400 -> text-slate-500 */}
                <label htmlFor="register-lastName" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Nom</label>
                <div className="relative">
                  <input id="register-lastName" name="lastName" type="text" value={formData.lastName} onChange={handleChange}
                    className={`w-full px-4 py-3 pl-10 border rounded-xl outline-none transition-all ${errors.lastName ? 'border-red-300 ring-1 ring-red-100' : 'border-gray-100 focus:border-[#357A32]'}`} 
                  />
                  <User className="h-4 w-4 text-gray-300 absolute left-3.5 top-3.5" />
                </div>
                {errors.lastName && <p role="alert" className="text-[10px] text-red-500">{errors.lastName}</p>}
              </div>
            </div>

            <div className="space-y-1">
              {/* CHANGÉ : text-gray-400 -> text-slate-500 */}
              <label htmlFor="register-email" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Adresse email</label>
              <div className="relative">
                <input id="register-email" name="email" type="email" value={formData.email} onChange={handleChange}
                  className={`w-full px-4 py-3 pl-10 border rounded-xl outline-none transition-all ${errors.email ? 'border-red-300 ring-1 ring-red-100' : 'border-gray-100 focus:border-[#357A32]'}`} 
                />
                <Mail className="h-4 w-4 text-gray-300 absolute left-3.5 top-3.5" />
              </div>
              {errors.email && <p className="text-[10px] text-red-500 font-bold mt-1 ml-1">{errors.email}</p>}
            </div>

            <div className="space-y-1">
              {/* CHANGÉ : text-gray-400 -> text-slate-500 */}
              <label htmlFor="register-password" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Mot de passe</label>
              <div className="relative">
                <input id="register-password" name="password" type={showPassword ? 'text' : 'password'} value={formData.password} onChange={handleChange}
                  className={`w-full px-4 py-3 pl-10 pr-10 border rounded-xl outline-none transition-all ${errors.password ? 'border-red-300 ring-1 ring-red-100' : 'border-gray-100 focus:border-[#357A32]'}`} 
                />
                <Lock className="h-4 w-4 text-gray-300 absolute left-3.5 top-3.5" />
                <button type="button" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3.5 text-gray-300 hover:text-gray-500">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              
              <p className="text-[10px] text-slate-500">8 à 128 caractères, avec une majuscule, un chiffre et un caractère spécial.</p>
              {errors.password && <p role="alert" className="text-[10px] text-red-500 font-bold mt-1 ml-1">{errors.password}</p>}
              {formData.password && (
                <div className="mt-2 px-1">
                  <div className="flex justify-between items-center mb-1">
                    {/* CHANGÉ : text-gray-400 -> text-slate-400 (discret pour la barre) */}
                    <span className="text-[9px] font-bold uppercase tracking-tighter text-slate-400">Sécurité: {passwordStrength.label}</span>
                  </div>
                  <div className="h-1 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full transition-all duration-500 ${passwordStrength.color}`} style={{ width: `${(passwordStrength.strength / 3) * 100}%` }} />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1">
              {/* CHANGÉ : text-gray-400 -> text-slate-500 */}
              <label htmlFor="register-confirmPassword" className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Confirmation</label>
              <div className="relative">
                <input id="register-confirmPassword" name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} value={formData.confirmPassword} onChange={handleChange}
                  className={`w-full px-4 py-3 pl-10 border rounded-xl outline-none transition-all ${errors.confirmPassword ? 'border-red-300 ring-1 ring-red-100' : 'border-gray-100 focus:border-[#357A32]'}`} 
                />
                <Lock className="h-4 w-4 text-gray-300 absolute left-3.5 top-3.5" />
                <button type="button" aria-label={showConfirmPassword ? 'Masquer la confirmation' : 'Afficher la confirmation'} onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-3.5 text-gray-300 hover:text-gray-500">
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.confirmPassword && <p className="text-[10px] text-red-500 font-bold mt-1 ml-1">{errors.confirmPassword}</p>}
            </div>

            <button type="submit" disabled
              className="w-full bg-[#4B2E05] hover:bg-[#357A32] text-white py-4 rounded-2xl text-[11px] font-bold uppercase tracking-[0.2em] shadow-lg shadow-black/10 transition-all active:scale-[0.98] disabled:opacity-50 flex justify-center items-center"
            >
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Créer mon compte'}
            </button>
            </fieldset>
          </form>

          <div className="mt-8 pt-6 border-t border-gray-50 text-center">
            {/* CHANGÉ : text-gray-400 -> text-slate-500 */}
            <p className="text-xs text-slate-500 font-medium">
              DÉJÀ PARMI NOUS ?{' '}
              <Link to="/login" className="text-[#357A32] font-bold hover:underline ml-1">
                SE CONNECTER
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
