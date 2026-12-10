import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import {
  useCreateWorkshopMutation,
  useDeleteWorkshopMutation,
  useGetAdminProducersQuery,
  useGetAdminWorkshopsQuery,
  useGetBookingsQuery,
  useUpdateBookingStatusMutation,
  useUpdateWorkshopMutation,
} from '../../state/apiService';
import type { Workshop, WorkshopBooking, WorkshopPayload } from '../../types';
import { formatWorkshopDate, seatsLeft } from '../../features/ateliers/workshopFormat';

const EMPTY: WorkshopPayload = {
  title: '',
  summary: '',
  description: '',
  photoUrl: '',
  photoAlt: '',
  location: '',
  durationMinutes: 120,
  price: 0,
  startsAt: '',
  capacity: 10,
  producerId: null,
  status: 'draft',
};

/** Convertit un ISO en valeur d'input datetime-local (heure locale du navigateur). */
const toLocalInput = (iso?: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const toForm = (workshop: Workshop): WorkshopPayload => ({
  slug: workshop.slug,
  title: workshop.title,
  summary: workshop.summary || '',
  description: workshop.description || '',
  photoUrl: workshop.photoUrl || '',
  photoAlt: workshop.photoAlt || '',
  location: workshop.location,
  durationMinutes: workshop.durationMinutes,
  price: Number(workshop.price),
  startsAt: toLocalInput(workshop.startsAt),
  capacity: workshop.capacity,
  producerId: workshop.producerId || null,
  status: workshop.status,
});

/**
 * Administration des ateliers datés et des réservations.
 *
 * Aucun paiement en ligne : chaque réservation arrive en « en attente » et
 * l'équipe la confirme ou l'annule ici. L'API et la base refusent les
 * dépassements de capacité (garde-fous testés) ; l'écran affiche donc les
 * places restantes réelles.
 */
const AdminWorkshops: React.FC = () => {
  const { data: workshops = [], isLoading } = useGetAdminWorkshopsQuery();
  const { data: producers = [] } = useGetAdminProducersQuery();
  const { data: bookings = [] } = useGetBookingsQuery(undefined);
  const [createWorkshop, { isLoading: isCreating }] = useCreateWorkshopMutation();
  const [updateWorkshop, { isLoading: isUpdating }] = useUpdateWorkshopMutation();
  const [deleteWorkshop] = useDeleteWorkshopMutation();
  const [updateBookingStatus] = useUpdateBookingStatusMutation();

  const [editing, setEditing] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState<WorkshopPayload>(EMPTY);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [bookingFilter, setBookingFilter] = useState<'all' | WorkshopBooking['status']>('all');

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const pendingCount = bookings.filter((booking) => booking.status === 'pending').length;

  const filteredBookings = useMemo(
    () => (bookingFilter === 'all' ? bookings : bookings.filter((booking) => booking.status === bookingFilter)),
    [bookings, bookingFilter],
  );

  const openNew = () => {
    setForm(EMPTY);
    setEditing(null);
    setIsNew(true);
  };

  const openEdit = (workshop: Workshop) => {
    setForm(toForm(workshop));
    setEditing(workshop.id);
    setIsNew(false);
  };

  const closePanel = () => {
    setEditing(null);
    setIsNew(false);
    setForm(EMPTY);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload: WorkshopPayload = {
      ...form,
      summary: form.summary || '',
      description: form.description || '',
      photoUrl: form.photoUrl || null,
      photoAlt: form.photoAlt || null,
      producerId: form.producerId || null,
      durationMinutes: Number(form.durationMinutes),
      price: Number(form.price),
      capacity: Number(form.capacity),
      // L'API attend un ISO : datetime-local est interprété en heure locale.
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : '',
    };
    try {
      if (isNew) {
        await createWorkshop(payload).unwrap();
        setFeedback({ type: 'ok', text: 'Atelier créé.' });
      } else if (editing) {
        await updateWorkshop({ id: editing, patch: payload }).unwrap();
        setFeedback({ type: 'ok', text: 'Atelier enregistré.' });
      }
      closePanel();
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.data?.message || 'Enregistrement impossible.' });
    }
  };

  const remove = async (workshop: Workshop) => {
    if (!window.confirm(`Supprimer « ${workshop.title} » ? Les réservations liées seront perdues.`)) return;
    try {
      await deleteWorkshop(workshop.id).unwrap();
      setFeedback({ type: 'ok', text: 'Atelier supprimé.' });
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.data?.message || 'Suppression impossible.' });
    }
  };

  const changeBooking = async (booking: WorkshopBooking, status: WorkshopBooking['status']) => {
    try {
      await updateBookingStatus({ id: booking.id, status }).unwrap();
      setFeedback({ type: 'ok', text: `Réservation de ${booking.name} : ${status === 'confirmed' ? 'confirmée' : status === 'cancelled' ? 'annulée' : 'remise en attente'}.` });
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.data?.message || 'Mise à jour impossible.' });
    }
  };

  const busy = isCreating || isUpdating;

  return (
    <AdminShell>
      <div className="p-6 lg:p-10 bg-[#F5F2EA] min-h-screen">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="font-seasons text-3xl text-[#4B2E05]">Ateliers & réservations</h1>
              <p className="text-sm text-[#4B2E05]/60 mt-1">
                Dates, capacités et demandes de réservation. Aucun paiement en ligne : la confirmation est manuelle.
              </p>
            </div>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
            >
              <Plus className="h-4 w-4" /> Nouvel atelier
            </button>
          </div>

          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`mb-6 flex items-start gap-3 rounded-xl border p-4 ${
                feedback.type === 'error' ? 'bg-red-50 border-red-200' : 'bg-[#357A32]/10 border-[#357A32]/30'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-[#357A32] mt-0.5" />
              )}
              <p className="font-seasons text-[#4B2E05]">{feedback.text}</p>
            </div>
          )}

          <h2 className="font-seasons text-xl text-[#4B2E05] mb-3">Ateliers</h2>
          {isLoading ? (
            <div className="flex items-center gap-3 text-[#4B2E05]/70 py-10" role="status">
              <Loader2 className="h-5 w-5 animate-spin" /> Chargement des ateliers…
            </div>
          ) : workshops.length === 0 ? (
            <div className="bg-white border border-[#4B2E05]/10 rounded-2xl p-10 text-center">
              <p className="font-seasons text-[#4B2E05]">Aucun atelier. Créez la première date.</p>
            </div>
          ) : (
            <div className="bg-white border border-[#4B2E05]/10 rounded-2xl overflow-x-auto mb-12">
              <table className="w-full text-left">
                <thead className="bg-[#F5F2EA] text-[#4B2E05]/70 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Atelier</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Places</th>
                    <th className="px-4 py-3">Prix</th>
                    <th className="px-4 py-3">Statut</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#4B2E05]/10">
                  {workshops.map((workshop) => (
                    <tr key={workshop.id} className="align-top">
                      <td className="px-4 py-4">
                        <p className="font-seasons text-[#4B2E05]">{workshop.title}</p>
                        <p className="text-xs text-[#4B2E05]/50">/ateliers/{workshop.slug}</p>
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">
                        {formatWorkshopDate(workshop.startsAt) || '—'}
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">
                        {workshop.seatsTaken}/{workshop.capacity}
                        <span className="block text-xs text-[#4B2E05]/45">{seatsLeft(workshop)} libre(s)</span>
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">{Number(workshop.price).toFixed(3)} TND</td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full ${
                            workshop.status === 'published'
                              ? 'bg-[#357A32]/10 text-[#357A32]'
                              : workshop.status === 'cancelled'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-[#4B2E05]/10 text-[#4B2E05]/70'
                          }`}
                        >
                          {workshop.status === 'published' ? 'Publié' : workshop.status === 'cancelled' ? 'Annulé' : 'Brouillon'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateWorkshop({
                                id: workshop.id,
                                patch: { status: workshop.status === 'published' ? 'draft' : 'published' },
                              })
                            }
                            className="text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                          >
                            {workshop.status === 'published' ? 'Dépublier' : 'Publier'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(workshop)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(workshop)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
            <h2 className="font-seasons text-xl text-[#4B2E05]">
              Réservations
              {pendingCount > 0 && (
                <span className="ml-3 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#4B2E05] text-white">
                  {pendingCount} en attente
                </span>
              )}
            </h2>
            <select
              value={bookingFilter}
              onChange={(event) => setBookingFilter(event.target.value as typeof bookingFilter)}
              className="px-3 py-2 rounded-xl border border-[#4B2E05]/20 bg-white text-sm text-[#4B2E05]"
            >
              <option value="all">Toutes</option>
              <option value="pending">En attente</option>
              <option value="confirmed">Confirmées</option>
              <option value="cancelled">Annulées</option>
            </select>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white border border-[#4B2E05]/10 rounded-2xl p-10 text-center">
              <p className="font-seasons text-[#4B2E05]">Aucune réservation pour le moment.</p>
            </div>
          ) : (
            <div className="bg-white border border-[#4B2E05]/10 rounded-2xl overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F5F2EA] text-[#4B2E05]/70 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Demandeur</th>
                    <th className="px-4 py-3">Atelier</th>
                    <th className="px-4 py-3">Places</th>
                    <th className="px-4 py-3">Statut</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#4B2E05]/10">
                  {filteredBookings.map((booking) => (
                    <tr key={booking.id} className="align-top">
                      <td className="px-4 py-4">
                        <p className="font-seasons text-[#4B2E05]">{booking.name}</p>
                        <a href={`mailto:${booking.email}`} className="text-xs text-[#357A32] hover:underline">
                          {booking.email}
                        </a>
                        {booking.phone && <p className="text-xs text-[#4B2E05]/50">{booking.phone}</p>}
                        {booking.message && (
                          <p className="text-xs text-[#4B2E05]/60 mt-1 max-w-xs">{booking.message}</p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">
                        {booking.workshop?.title || '—'}
                        <span className="block text-xs text-[#4B2E05]/45">
                          {formatWorkshopDate(booking.workshop?.startsAt) || ''}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">{booking.seats}</td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full ${
                            booking.status === 'confirmed'
                              ? 'bg-[#357A32]/10 text-[#357A32]'
                              : booking.status === 'cancelled'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {booking.status === 'confirmed' ? 'Confirmée' : booking.status === 'cancelled' ? 'Annulée' : 'En attente'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          {booking.status !== 'confirmed' && (
                            <button
                              type="button"
                              onClick={() => changeBooking(booking, 'confirmed')}
                              className="text-xs font-semibold px-3 py-2 rounded-lg bg-[#357A32] text-white hover:bg-[#4B2E05] transition-colors"
                            >
                              Confirmer
                            </button>
                          )}
                          {booking.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => changeBooking(booking, 'cancelled')}
                              className="text-xs font-semibold px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 transition-colors"
                            >
                              Annuler
                            </button>
                          )}
                          {booking.status === 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => changeBooking(booking, 'pending')}
                              className="text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 text-[#4B2E05] hover:border-[#357A32] transition-colors"
                            >
                              Remettre en attente
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-xs text-[#4B2E05]/50 mt-8">
            Rubrique publique :{' '}
            <Link to="/ateliers" className="text-[#357A32] underline">
              /ateliers
            </Link>
            . L’atelier éditorial « Carnets de terroir » (/atelier-producteurs) reste une démonstration locale et ne
            dépend pas de cette page.
          </p>
        </div>
      </div>

      {(isNew || editing) && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4">
          <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-3xl my-8 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between mb-6">
              <h2 className="font-seasons text-2xl text-[#4B2E05]">
                {isNew ? 'Nouvel atelier' : 'Modifier l’atelier'}
              </h2>
              <button type="button" onClick={closePanel} aria-label="Fermer" className="text-[#4B2E05]/50 hover:text-[#4B2E05]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-sm text-[#4B2E05] mb-1 block">Titre *</span>
                <input
                  required
                  minLength={3}
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Date et heure *</span>
                <input
                  required
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) => setForm({ ...form, startsAt: event.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Lieu *</span>
                <input
                  required
                  value={form.location}
                  onChange={(event) => setForm({ ...form, location: event.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Capacité (places) *</span>
                <input
                  required
                  type="number"
                  min={1}
                  max={500}
                  value={form.capacity}
                  onChange={(event) => setForm({ ...form, capacity: Number(event.target.value) })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Durée (minutes) *</span>
                <input
                  required
                  type="number"
                  min={15}
                  max={1440}
                  value={form.durationMinutes}
                  onChange={(event) => setForm({ ...form, durationMinutes: Number(event.target.value) })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Prix par personne (TND)</span>
                <input
                  type="number"
                  min={0}
                  step="0.001"
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: Number(event.target.value) })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
                <span className="text-xs text-[#4B2E05]/50">0 = gratuit. Aucun paiement en ligne.</span>
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Statut</span>
                <select
                  value={form.status || 'draft'}
                  onChange={(event) => setForm({ ...form, status: event.target.value as WorkshopPayload['status'] })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                >
                  <option value="draft">Brouillon (non visible)</option>
                  <option value="published">Publié</option>
                  <option value="cancelled">Annulé</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm text-[#4B2E05] mb-1 block">Producteur associé (facultatif)</span>
                <select
                  value={form.producerId || ''}
                  onChange={(event) => setForm({ ...form, producerId: event.target.value || null })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                >
                  <option value="">Aucun</option>
                  {producers.map((producer) => (
                    <option key={producer.id} value={producer.id}>
                      {producer.name} — {producer.locality}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm text-[#4B2E05] mb-1 block">Résumé (carte publique)</span>
                <textarea
                  rows={2}
                  value={form.summary || ''}
                  onChange={(event) => setForm({ ...form, summary: event.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm text-[#4B2E05] mb-1 block">Déroulé complet</span>
                <textarea
                  rows={4}
                  value={form.description || ''}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Photo (URL ou /images/…)</span>
                <input
                  value={form.photoUrl || ''}
                  onChange={(event) => setForm({ ...form, photoUrl: event.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Texte alternatif de la photo</span>
                <input
                  value={form.photoAlt || ''}
                  onChange={(event) => setForm({ ...form, photoAlt: event.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm text-[#4B2E05] mb-1 block">Identifiant d’URL (slug)</span>
                <input
                  value={form.slug || ''}
                  onChange={(event) => setForm({ ...form, slug: event.target.value })}
                  placeholder="Généré depuis le titre si laissé vide"
                  className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                />
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-3 mt-8">
              <button
                type="button"
                onClick={closePanel}
                className="px-5 py-3 rounded-xl border border-[#4B2E05]/20 text-[#4B2E05] font-seasons hover:border-[#357A32] transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#357A32] hover:bg-[#4B2E05] disabled:opacity-60 text-white font-seasons transition-colors"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
};

export default AdminWorkshops;
