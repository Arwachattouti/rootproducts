import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRequestPasswordResetMutation } from '../../state/apiService';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [requestReset, { isLoading, error }] = useRequestPasswordResetMutation();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try { await requestReset({ email }).unwrap(); setSent(true); } catch { setSent(true); }
  };

  return <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-12">
    <h1 className="text-3xl font-semibold text-cacao">Réinitialiser mon mot de passe</h1>
    {sent ? <p role="status" aria-live="polite" className="mt-5 rounded-lg bg-green-50 p-4 text-green-900">Si un compte correspond à cette adresse, un lien de réinitialisation a été envoyé.</p> : <form className="mt-6 space-y-5" onSubmit={submit}>
      <label className="block font-medium" htmlFor="reset-email">Adresse e-mail</label>
      <input id="reset-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-11 w-full rounded-lg border px-3" />
      {error && <p role="alert" className="text-red-700">La demande n’a pas pu être envoyée. Réessayez plus tard.</p>}
      <button type="button" disabled={isLoading} className="min-h-11 rounded-lg bg-olive px-5 font-semibold text-white">{isLoading ? 'Envoi…' : 'Recevoir un lien'}</button>
    </form>}
    <Link className="mt-6 text-olive underline" to="/login">Retour à la connexion</Link>
  </main>;
};

export default ForgotPassword;
