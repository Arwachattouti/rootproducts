import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useResetPasswordMutation } from '../../state/apiService';

const ResetPassword = () => {
  const [params] = useSearchParams();
  const email = params.get('email') || '';
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [complete, setComplete] = useState(false);
  const [reset, { isLoading, error }] = useResetPasswordMutation();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try { await reset({ email, token, password }).unwrap(); setComplete(true); } catch { /* message d’erreur affiché ci-dessous */ }
  };

  return <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-12">
    <h1 className="text-3xl font-semibold text-cacao">Choisir un nouveau mot de passe</h1>
    {complete ? <p role="status" aria-live="polite" className="mt-5 rounded-lg bg-green-50 p-4 text-green-900">Votre mot de passe a été modifié.</p> : <form className="mt-6 space-y-5" onSubmit={submit}>
      <label className="block font-medium" htmlFor="new-password">Nouveau mot de passe</label>
      <input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-11 w-full rounded-lg border px-3" />
      {(!email || !token) && <p role="alert" className="text-red-700">Le lien de réinitialisation est incomplet.</p>}
      {error && <p role="alert" className="text-red-700">Lien invalide ou expiré. Demandez un nouveau lien.</p>}
      <button type="button" disabled={isLoading || !email || !token} className="min-h-11 rounded-lg bg-olive px-5 font-semibold text-white">{isLoading ? 'Enregistrement…' : 'Modifier le mot de passe'}</button>
    </form>}
    <Link className="mt-6 text-olive underline" to="/login">Retour à la connexion</Link>
  </main>;
};

export default ResetPassword;
