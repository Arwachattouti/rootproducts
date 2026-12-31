import { getApiErrorMessage } from '../../utils/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, CheckCircle2, Mail, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty } from '../../components/admin/AdminState';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminField,
  AdminModal,
  AdminPageHeader,
  AdminSearch,
  AdminSectionTitle,
  AdminSelect,
  AdminStatCard,
  AdminStatGrid,
  AdminTable,
  AdminTd,
  AdminTh,
  AdminThead,
  AdminToolbar,
  ADMIN_ICON_BUTTON,
  ADMIN_ROW,
  INPUT,
  SURFACE,
  type BadgeTone,
} from '../../components/admin/ui';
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

const WORKSHOP_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  published: { label: 'Publié', tone: 'success' },
  draft: { label: 'Brouillon', tone: 'neutral' },
  cancelled: { label: 'Annulé', tone: 'danger' },
};

const BOOKING_STATUS: Record<WorkshopBooking['status'], { label: string; tone: BadgeTone }> = {
  pending: { label: 'En attente', tone: 'warning' },
  confirmed: { label: 'Confirmée', tone: 'success' },
  cancelled: { label: 'Annulée', tone: 'danger' },
};

const money = (value: unknown) => `${Number(value || 0).toFixed(3)} TND`;

/**
 * Administration des ateliers datés et des réservations.
 *
 * Aucun paiement en ligne : chaque réservation arrive en « en attente » et
 * l'équipe la confirme ou l'annule ici. L'API et la base refusent les
 * dépassements de capacité (garde-fous testés) ; l'écran affiche donc les
 * places restantes réelles.
 *
 * Mise en page harmonisée : deux statistiques de synthèse, deux tableaux
 * (cartes sur téléphone), une modale unique pour créer/modifier et une
 * confirmation de suppression.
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
  const [workshopFilter, setWorkshopFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [workshopSearch, setWorkshopSearch] = useState('');
  const [toDelete, setToDelete] = useState<Workshop | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const pendingCount = bookings.filter((booking) => booking.status === 'pending').length;

  const visibleWorkshops = useMemo(() => {
    const term = workshopSearch.trim().toLowerCase();
    if (!term) return workshops;
    return workshops.filter((workshop) => workshop.title.toLowerCase().includes(term));
  }, [workshops, workshopSearch]);

  const filteredBookings = useMemo(() => {
    const term = search.trim().toLowerCase();
    return bookings.filter((booking) => {
      const matchesStatus = bookingFilter === 'all' || booking.status === bookingFilter;
      const matchesWorkshop = workshopFilter === 'all' || booking.workshopId === workshopFilter;
      const matchesSearch =
        !term ||
        [booking.name, booking.email, booking.workshop?.title, booking.phone]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term));
      return matchesStatus && matchesWorkshop && matchesSearch;
    });
  }, [bookings, bookingFilter, workshopFilter, search]);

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
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Enregistrement impossible.') });
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteWorkshop(toDelete.id).unwrap();
      setFeedback({ type: 'ok', text: 'Atelier supprimé.' });
      setToDelete(null);
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Suppression impossible.') });
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const changeBooking = async (booking: WorkshopBooking, status: WorkshopBooking['status']) => {
    try {
      await updateBookingStatus({ id: booking.id, status }).unwrap();
      setFeedback({
        type: 'ok',
        text: `Réservation de ${booking.name} : ${
          status === 'confirmed' ? 'confirmée' : status === 'cancelled' ? 'annulée' : 'remise en attente'
        }.`,
      });
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Mise à jour impossible.') });
    }
  };

  const togglePublish = async (workshop: Workshop) => {
    try {
      await updateWorkshop({
        id: workshop.id,
        patch: { status: workshop.status === 'published' ? 'draft' : 'published' },
      }).unwrap();
      setFeedback({
        type: 'ok',
        text: workshop.status === 'published' ? 'Atelier retiré du site.' : 'Atelier publié.',
      });
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Changement de statut impossible.') });
    }
  };

  const busy = isCreating || isUpdating;
  const seatsBooked = workshops.reduce((sum, workshop) => sum + Number(workshop.seatsTaken || 0), 0);
  const capacity = workshops.reduce((sum, workshop) => sum + Number(workshop.capacity || 0), 0);

  const workshopActions = (workshop: Workshop) => (
    <div className="flex flex-wrap justify-end gap-2">
      <AdminButton size="sm" variant="secondary" onClick={() => togglePublish(workshop)}>
        {workshop.status === 'published' ? 'Dépublier' : 'Publier'}
      </AdminButton>
      <button
        type="button"
        onClick={() => openEdit(workshop)}
        className={ADMIN_ICON_BUTTON}
        aria-label="Modifier"
        title="Modifier"
      >
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => setToDelete(workshop)}
        className={`${ADMIN_ICON_BUTTON} hover:bg-rose-600`}
        aria-label="Supprimer"
        title="Supprimer"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  const bookingActions = (booking: WorkshopBooking) => (
    <div className="flex flex-wrap justify-end gap-2">
      {booking.status !== 'confirmed' && (
        <AdminButton size="sm" onClick={() => changeBooking(booking, 'confirmed')}>
          Confirmer
        </AdminButton>
      )}
      {booking.status !== 'cancelled' && (
        <AdminButton size="sm" variant="danger" onClick={() => changeBooking(booking, 'cancelled')}>
          Annuler
        </AdminButton>
      )}
      {booking.status === 'cancelled' && (
        <AdminButton size="sm" variant="secondary" onClick={() => changeBooking(booking, 'pending')}>
          Remettre en attente
        </AdminButton>
      )}
    </div>
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader
          title="Ateliers & réservations"
          description="Dates, capacités et demandes de réservation. Aucun paiement en ligne : la confirmation est manuelle."
          actions={
            <AdminButton onClick={openNew} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              Nouvel atelier
            </AdminButton>
          }
        />

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
              feedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <p className="flex-1 font-medium">{feedback.text}</p>
          </div>
        )}

        <AdminStatGrid>
          <AdminStatCard
            label="Ateliers"
            value={workshops.length}
            hint="Dates programmées"
            icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard
            label="Réservations en attente"
            value={pendingCount}
            hint={pendingCount > 0 ? 'À confirmer manuellement' : 'Aucune demande en attente'}
            tone={pendingCount > 0 ? 'warning' : 'neutral'}
            icon={<Users className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard label="Places réservées" value={seatsBooked} hint={`Sur ${capacity} places ouvertes`} />
          <AdminStatCard label="Confirmées" value={bookings.filter((b) => b.status === 'confirmed').length} hint="Participants attendus" tone="success" />
        </AdminStatGrid>

        {/* 3. Recherche : les ateliers se filtrent comme les réservations */}
        <AdminToolbar>
          <AdminSearch
            value={workshopSearch}
            onChange={setWorkshopSearch}
            placeholder="Rechercher un atelier…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un atelier"
          />
        </AdminToolbar>

        {/* 4. Ateliers */}
        <section>
          <AdminSectionTitle title="Ateliers" description="Dates programmées et places restantes." />

          {isLoading ? (
            <AdminCard flush>
              <p className="p-10 text-center text-sm text-gray-500" role="status">
                Chargement des ateliers…
              </p>
            </AdminCard>
          ) : workshops.length === 0 ? (
            <AdminCard flush>
              <AdminEmpty
                title="Aucun atelier programmé"
                description="Créez la première date : elle apparaîtra sur /ateliers une fois publiée."
                action={
                  <AdminButton onClick={openNew} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                    Nouvel atelier
                  </AdminButton>
                }
              />
            </AdminCard>
          ) : (
            <>
              <div className="space-y-3 lg:hidden">
                {visibleWorkshops.map((workshop) => (
                  <div key={workshop.id} className={`${SURFACE} p-4`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black text-gray-900">{workshop.title}</p>
                        <p className="text-xs text-gray-400">{formatWorkshopDate(workshop.startsAt) || '—'}</p>
                      </div>
                      <AdminBadge tone={WORKSHOP_STATUS[workshop.status]?.tone || 'neutral'} dot>
                        {WORKSHOP_STATUS[workshop.status]?.label || workshop.status}
                      </AdminBadge>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      {workshop.seatsTaken}/{workshop.capacity} places · {seatsLeft(workshop)} libre(s) ·{' '}
                      {money(workshop.price)}
                    </p>
                    <div className="mt-3 flex justify-end border-t border-gray-50 pt-3">{workshopActions(workshop)}</div>
                  </div>
                ))}
              </div>

              <div className="hidden lg:block">
                <AdminTable aria-label="Ateliers programmés">
                  <AdminThead>
                    <tr>
                      <AdminTh>Atelier</AdminTh>
                      <AdminTh>Date</AdminTh>
                      <AdminTh>Places</AdminTh>
                      <AdminTh>Prix</AdminTh>
                      <AdminTh>Statut</AdminTh>
                      <AdminTh align="right">Actions</AdminTh>
                    </tr>
                  </AdminThead>
                  <tbody>
                    {visibleWorkshops.map((workshop) => (
                      <tr key={workshop.id} className={ADMIN_ROW}>
                        <AdminTd>
                          <p className="font-bold text-gray-900">{workshop.title}</p>
                          <p className="text-xs text-gray-400">/ateliers/{workshop.slug}</p>
                        </AdminTd>
                        <AdminTd className="text-gray-500">{formatWorkshopDate(workshop.startsAt) || '—'}</AdminTd>
                        <AdminTd>
                          <span className="font-semibold text-gray-900">
                            {workshop.seatsTaken}/{workshop.capacity}
                          </span>
                          <span className="block text-xs text-gray-400">{seatsLeft(workshop)} libre(s)</span>
                        </AdminTd>
                        <AdminTd className="font-semibold text-gray-900">{money(workshop.price)}</AdminTd>
                        <AdminTd>
                          <AdminBadge tone={WORKSHOP_STATUS[workshop.status]?.tone || 'neutral'} dot>
                            {WORKSHOP_STATUS[workshop.status]?.label || workshop.status}
                          </AdminBadge>
                        </AdminTd>
                        <AdminTd align="right">{workshopActions(workshop)}</AdminTd>
                      </tr>
                    ))}
                  </tbody>
                </AdminTable>
              </div>
            </>
          )}
        </section>

        {/* Réservations */}
        <section>
          <AdminSectionTitle
            title="Réservations"
            description={
              pendingCount > 0
                ? `${pendingCount} demande(s) en attente de confirmation.`
                : 'Demandes reçues, toutes traitées.'
            }
            actions={pendingCount > 0 ? <AdminBadge tone="warning">{pendingCount} en attente</AdminBadge> : undefined}
          />

          <AdminToolbar className="mb-4">
            <AdminSearch
              value={search}
              onChange={setSearch}
              placeholder="Nom, e-mail, atelier…"
              icon={<Search className="h-4 w-4" aria-hidden="true" />}
              label="Rechercher une réservation"
            />
            <AdminSelect
              label="Filtrer par atelier"
              value={workshopFilter}
              onChange={(event) => setWorkshopFilter(event.target.value)}
            >
              <option value="all">Tous les ateliers</option>
              {visibleWorkshops.map((workshop) => (
                <option key={workshop.id} value={workshop.id}>
                  {workshop.title}
                </option>
              ))}
            </AdminSelect>
            <AdminSelect
              label="Filtrer par statut"
              value={bookingFilter}
              onChange={(event) => setBookingFilter(event.target.value as typeof bookingFilter)}
            >
              <option value="all">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="confirmed">Confirmées</option>
              <option value="cancelled">Annulées</option>
            </AdminSelect>
          </AdminToolbar>

          {filteredBookings.length === 0 ? (
            <AdminCard flush>
              <AdminEmpty
                title="Aucune réservation"
                description={
                  bookings.length === 0
                    ? 'Les demandes déposées depuis /ateliers apparaîtront ici.'
                    : 'Aucune réservation ne correspond à ces filtres.'
                }
              />
            </AdminCard>
          ) : (
            <>
              <div className="space-y-3 lg:hidden">
                {filteredBookings.map((booking) => (
                  <div key={booking.id} className={`${SURFACE} p-4`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black text-gray-900">{booking.name}</p>
                        <p className="truncate text-xs text-gray-400">{booking.email}</p>
                      </div>
                      <AdminBadge tone={BOOKING_STATUS[booking.status]?.tone || 'neutral'} dot>
                        {BOOKING_STATUS[booking.status]?.label || booking.status}
                      </AdminBadge>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      {booking.workshop?.title || '—'} · {booking.seats} place(s)
                    </p>
                    {booking.message && <p className="mt-1 text-xs text-gray-400">{booking.message}</p>}
                    <div className="mt-3 flex justify-end border-t border-gray-50 pt-3">{bookingActions(booking)}</div>
                  </div>
                ))}
              </div>

              <div className="hidden lg:block">
                <AdminTable aria-label="Réservations d’ateliers">
                  <AdminThead>
                    <tr>
                      <AdminTh>Demandeur</AdminTh>
                      <AdminTh>Atelier</AdminTh>
                      <AdminTh>Places</AdminTh>
                      <AdminTh>Statut</AdminTh>
                      <AdminTh align="right">Actions</AdminTh>
                    </tr>
                  </AdminThead>
                  <tbody>
                    {filteredBookings.map((booking) => (
                      <tr key={booking.id} className={ADMIN_ROW}>
                        <AdminTd>
                          <p className="font-bold text-gray-900">{booking.name}</p>
                          <a href={`mailto:${booking.email}`} className="text-xs text-gray-500 hover:underline">
                            {booking.email}
                          </a>
                          {booking.phone && <p className="text-xs text-gray-400">{booking.phone}</p>}
                          {booking.message && <p className="mt-1 max-w-xs text-xs text-gray-400">{booking.message}</p>}
                        </AdminTd>
                        <AdminTd>
                          <p className="text-gray-700">{booking.workshop?.title || '—'}</p>
                          <p className="text-xs text-gray-400">{formatWorkshopDate(booking.workshop?.startsAt) || ''}</p>
                        </AdminTd>
                        <AdminTd className="font-semibold text-gray-900">{booking.seats}</AdminTd>
                        <AdminTd>
                          <AdminBadge tone={BOOKING_STATUS[booking.status]?.tone || 'neutral'} dot>
                            {BOOKING_STATUS[booking.status]?.label || booking.status}
                          </AdminBadge>
                        </AdminTd>
                        <AdminTd align="right">{bookingActions(booking)}</AdminTd>
                      </tr>
                    ))}
                  </tbody>
                </AdminTable>
              </div>
            </>
          )}
        </section>

        <p className="flex flex-wrap items-center gap-2 text-xs text-gray-400">
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          Rubrique publique :{' '}
          <Link to="/ateliers" className="font-semibold text-gray-600 underline">
            /ateliers
          </Link>
          . L’atelier éditorial « Carnets de terroir » (/atelier-producteurs) reste une démonstration locale et ne dépend
          pas de cette page.
        </p>
      </div>

      {/* Formulaire atelier */}
      <AdminModal
        open={isNew || Boolean(editing)}
        onClose={closePanel}
        title={isNew ? 'Nouvel atelier' : 'Modifier l’atelier'}
        description="Aucun paiement en ligne : la réservation est une demande confirmée à la main."
        size="xl"
        footer={
          <>
            <AdminButton variant="secondary" onClick={closePanel}>
              Annuler
            </AdminButton>
            <AdminButton type="submit" form="admin-workshop-form" disabled={busy}>
              {busy ? 'Enregistrement…' : 'Enregistrer'}
            </AdminButton>
          </>
        }
      >
        <form id="admin-workshop-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Titre" required className="sm:col-span-2">
            <input
              required
              minLength={3}
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Date et heure" required>
            <input
              required
              type="datetime-local"
              value={form.startsAt}
              onChange={(event) => setForm({ ...form, startsAt: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Lieu" required>
            <input
              required
              value={form.location}
              onChange={(event) => setForm({ ...form, location: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Capacité (places)" required>
            <input
              required
              type="number"
              min={1}
              max={500}
              value={form.capacity}
              onChange={(event) => setForm({ ...form, capacity: Number(event.target.value) })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Durée (minutes)" required>
            <input
              required
              type="number"
              min={15}
              max={1440}
              value={form.durationMinutes}
              onChange={(event) => setForm({ ...form, durationMinutes: Number(event.target.value) })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Prix par personne (TND)" hint="0 = gratuit. Aucun paiement en ligne.">
            <input
              type="number"
              min={0}
              step="0.001"
              value={form.price}
              onChange={(event) => setForm({ ...form, price: Number(event.target.value) })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Statut">
            <select
              value={form.status || 'draft'}
              onChange={(event) => setForm({ ...form, status: event.target.value as WorkshopPayload['status'] })}
              className={INPUT}
            >
              <option value="draft">Brouillon (non visible)</option>
              <option value="published">Publié</option>
              <option value="cancelled">Annulé</option>
            </select>
          </AdminField>
          <AdminField label="Producteur associé (facultatif)" className="sm:col-span-2">
            <select
              value={form.producerId || ''}
              onChange={(event) => setForm({ ...form, producerId: event.target.value || null })}
              className={INPUT}
            >
              <option value="">Aucun</option>
              {producers.map((producer) => (
                <option key={producer.id} value={producer.id}>
                  {producer.name} — {producer.locality}
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Résumé (carte publique)" className="sm:col-span-2">
            <textarea
              rows={2}
              value={form.summary || ''}
              onChange={(event) => setForm({ ...form, summary: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Déroulé complet" className="sm:col-span-2">
            <textarea
              rows={4}
              value={form.description || ''}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Photo" hint="URL ou /images/…">
            <input
              value={form.photoUrl || ''}
              onChange={(event) => setForm({ ...form, photoUrl: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Texte alternatif de la photo">
            <input
              value={form.photoAlt || ''}
              onChange={(event) => setForm({ ...form, photoAlt: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Identifiant d’URL (slug)" hint="Généré depuis le titre si laissé vide" className="sm:col-span-2">
            <input
              value={form.slug || ''}
              onChange={(event) => setForm({ ...form, slug: event.target.value })}
              className={INPUT}
            />
          </AdminField>
        </form>
      </AdminModal>

      {/* Confirmation de suppression */}
      <AdminModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        size="md"
        title="Supprimer cet atelier ?"
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setToDelete(null)}>
              Annuler
            </AdminButton>
            <AdminButton variant="danger" onClick={remove} disabled={deleting}>
              {deleting ? 'Suppression…' : 'Supprimer définitivement'}
            </AdminButton>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          « <strong>{toDelete?.title}</strong> » sera supprimé et les réservations liées seront perdues. Pour le retirer
          temporairement du site, préférez « Dépublier ».
        </p>
      </AdminModal>
    </AdminShell>
  );
};

export default AdminWorkshops;
