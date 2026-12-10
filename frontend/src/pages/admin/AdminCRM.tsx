import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle, Clock, Mail, MessageSquare, Search, Tag, Trash2, User } from 'lucide-react';
import {
  useDeleteMessageMutation,
  useGetMessagesQuery,
  useUpdateMessageStatusMutation,
} from '../../state/apiService';
import toast from 'react-hot-toast';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminModal,
  AdminPageHeader,
  AdminSearch,
  AdminSelect,
  AdminStatCard,
  AdminStatGrid,
  AdminToolbar,
  SURFACE,
  type BadgeTone,
} from '../../components/admin/ui';

type MessageStatus = 'pending' | 'read' | 'replied';

const STATUS: Record<MessageStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Nouveau', tone: 'warning' },
  read: { label: 'Lu', tone: 'neutral' },
  replied: { label: 'Répondu', tone: 'success' },
};

const date = (value?: string) => {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('fr-FR');
};

/**
 * CRM & messages de contact.
 *
 * Deux colonnes sur grand écran (liste + détail), une seule sur téléphone où le
 * détail s'ouvre dans la modale commune. Les actions (marquer lu / répondu,
 * supprimer) restent identiques à l'API existante.
 */
const AdminCRM: React.FC = () => {
  const { data: messages, isLoading, isError, refetch } = useGetMessagesQuery();
  const [updateStatus] = useUpdateMessageStatusMutation();
  const [deleteMessage] = useDeleteMessageMutation();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Sur téléphone, le détail s'affiche en modale.
  const [mobileDetail, setMobileDetail] = useState(false);

  const filteredMessages = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return (messages || []).filter((message) => {
      const matchesStatus = statusFilter === 'all' || message.status === statusFilter;
      const matchesSearch =
        !term ||
        [message.name, message.email, message.subject, message.message]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(term));
      return matchesStatus && matchesSearch;
    });
  }, [messages, searchTerm, statusFilter]);

  const selectedMessage = (messages || []).find((message) => message._id === selectedMessageId) || null;

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      await updateStatus({ id, status }).unwrap();
      toast.success('Statut mis à jour.');
    } catch {
      toast.error('Mise à jour impossible.');
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteMessage(toDelete).unwrap();
      toast.success('Message supprimé.');
      if (selectedMessageId === toDelete) setSelectedMessageId(null);
      setToDelete(null);
    } catch {
      toast.error('Suppression impossible.');
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <AdminShell>
        <AdminLoading label="Chargement des messages…" />
      </AdminShell>
    );
  }

  if (isError) {
    return (
      <AdminShell>
        <AdminError
          error={{ message: 'Impossible de charger les messages.', hint: 'Réessayez dans un instant.', retryable: true }}
          onRetry={() => refetch()}
        />
      </AdminShell>
    );
  }

  const all = messages || [];
  const pending = all.filter((message) => message.status === 'pending').length;
  const replied = all.filter((message) => message.status === 'replied').length;

  /** Bloc de détail, partagé entre la colonne de droite et la modale mobile. */
  const detailPanel = (message: NonNullable<typeof selectedMessage>) => (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-ink-50 text-ink-500">
            <User className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-ink-950">{message.name}</h2>
            <p className="truncate text-sm text-ink-500">{message.email}</p>
          </div>
        </div>
        <AdminBadge tone={STATUS[message.status as MessageStatus]?.tone || 'neutral'} dot>
          {STATUS[message.status as MessageStatus]?.label || message.status}
        </AdminBadge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-[10px] bg-ink-50 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-ink-400">
            <Tag className="h-3 w-3" aria-hidden="true" /> Sujet
          </p>
          <p className="mt-1 text-sm font-semibold text-ink-900">{message.subject}</p>
        </div>
        <div className="rounded-[10px] bg-ink-50 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-ink-400">
            <Calendar className="h-3 w-3" aria-hidden="true" /> Reçu le
          </p>
          <p className="mt-1 text-sm font-semibold text-ink-900">{date(message.createdAt)}</p>
        </div>
      </div>

      <div>
        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-ink-400">
          <MessageSquare className="h-3 w-3" aria-hidden="true" /> Message
        </p>
        <div className="whitespace-pre-wrap rounded-[10px] border border-ink-100 bg-ink-50/60 p-4 text-sm leading-relaxed text-ink-800">
          {message.message}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-4">
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={message.status === 'read'}
          onClick={() => handleUpdateStatus(message._id, 'read')}
          icon={<CheckCircle className="h-4 w-4" aria-hidden="true" />}
        >
          Marquer comme lu
        </AdminButton>
        <AdminButton
          size="sm"
          variant="secondary"
          disabled={message.status === 'replied'}
          onClick={() => handleUpdateStatus(message._id, 'replied')}
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
        >
          Marquer comme répondu
        </AdminButton>
        <a
          href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.subject}`)}`}
          className="ml-auto inline-flex items-center justify-center gap-2 rounded-[10px] bg-gray-900 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-black"
        >
          <Mail className="h-4 w-4" aria-hidden="true" /> Répondre
        </a>
        <button
          type="button"
          onClick={() => setToDelete(message._id)}
          className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-rose-200 px-4 py-2 text-sm font-bold text-rose-700 transition-colors hover:bg-rose-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Supprimer
        </button>
      </div>
    </div>
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader
          title="CRM & Messages"
          description="Demandes reçues via le formulaire de contact du site."
        />

        <AdminStatGrid columns={3}>
          <AdminStatCard
            label="Messages"
            value={all.length}
            hint="Toutes demandes confondues"
            icon={<Mail className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard
            label="Non traités"
            value={pending}
            hint={pending > 0 ? 'À ouvrir et répondre' : 'Boîte à jour'}
            tone={pending > 0 ? 'warning' : 'neutral'}
          />
          <AdminStatCard label="Traités" value={replied} hint="Marqués comme répondus" tone="success" />
        </AdminStatGrid>

        <AdminToolbar>
          <AdminSearch
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Nom, e-mail, sujet, message…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un message"
          />
          <AdminSelect label="Filtrer par statut" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">Tous les statuts</option>
            <option value="pending">Nouveaux</option>
            <option value="read">Lus</option>
            <option value="replied">Répondus</option>
          </AdminSelect>
        </AdminToolbar>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Liste */}
          <div className="space-y-3 lg:col-span-5">
            {filteredMessages.length === 0 ? (
              <AdminCard flush>
                <AdminEmpty
                  title={all.length === 0 ? 'Aucun message reçu' : 'Aucun message ne correspond'}
                  description={
                    all.length === 0
                      ? 'Les demandes du formulaire de contact apparaîtront ici.'
                      : 'Effacez la recherche ou changez de statut.'
                  }
                />
              </AdminCard>
            ) : (
              filteredMessages.map((message) => {
                const active = selectedMessageId === message._id;
                return (
                  <button
                    key={message._id}
                    type="button"
                    onClick={() => {
                      setSelectedMessageId(message._id);
                      setMobileDetail(true);
                    }}
                    className={`w-full rounded-[14px] border p-4 text-left transition-all ${
                      active
                        ? 'border-gray-900 bg-white shadow-sm'
                        : 'border-ink-100 bg-white hover:border-ink-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        {message.status === 'pending' && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                        )}
                        <span className="truncate text-sm font-bold text-ink-950">{message.name}</span>
                      </div>
                      <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-ink-400">
                        {date(message.createdAt).split(' ')[0]}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-medium text-ink-500">{message.subject}</p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-400">{message.message}</p>
                  </button>
                );
              })
            )}
          </div>

          {/* Détail — colonne de droite sur grand écran */}
          <div className="hidden lg:col-span-7 lg:block">
            {selectedMessage ? (
              <div className={`${SURFACE} p-5 sm:p-6 lg:sticky lg:top-6`}>{detailPanel(selectedMessage)}</div>
            ) : (
              <AdminCard flush>
                <AdminEmpty
                  title="Sélectionnez un message"
                  description="Choisissez une demande dans la liste pour lire le détail et y répondre."
                  action={<MessageSquare className="h-8 w-8 text-ink-200" aria-hidden="true" />}
                />
              </AdminCard>
            )}
          </div>
        </div>
      </div>

      {/* Détail en modale sur téléphone */}
      <AdminModal
        open={mobileDetail && Boolean(selectedMessage)}
        onClose={() => setMobileDetail(false)}
        title={selectedMessage?.name || 'Message'}
        description={selectedMessage?.email}
      >
        {selectedMessage && detailPanel(selectedMessage)}
      </AdminModal>

      {/* Confirmation de suppression */}
      <AdminModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        size="md"
        title="Supprimer ce message ?"
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setToDelete(null)}>
              Annuler
            </AdminButton>
            <AdminButton variant="danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Suppression…' : 'Supprimer définitivement'}
            </AdminButton>
          </>
        }
      >
        <p className="text-sm text-ink-700">
          Le message et ses coordonnées seront retirés définitivement. Répondez-y d’abord si la demande est encore ouverte.
        </p>
      </AdminModal>
    </AdminShell>
  );
};

export default AdminCRM;
