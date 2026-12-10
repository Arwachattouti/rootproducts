import React, { useState } from 'react';
import { 
    Mail, 
    MessageSquare, 
    Trash2, 
    CheckCircle, 
    Clock, 
    Search, 
    Filter,
    ChevronRight,
    Loader2,
    User,
    Calendar,
    Tag
} from 'lucide-react';
import { 
    useGetMessagesQuery, 
    useUpdateMessageStatusMutation, 
    useDeleteMessageMutation 
} from '../../state/apiService';
import toast from 'react-hot-toast';
import AdminLayout from '../../components/AdminLayout';
import { AdminError, AdminLoading } from '../../components/admin/AdminState';

const AdminCRM: React.FC = () => {
    const { data: messages, isLoading, isError, refetch } = useGetMessagesQuery();
    const [updateStatus] = useUpdateMessageStatusMutation();
    const [deleteMessage] = useDeleteMessageMutation();

    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);

    const filteredMessages = messages?.filter(msg => {
        const matchesSearch = msg.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                             msg.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             msg.message.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === 'all' || msg.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const selectedMessage = messages?.find(m => m._id === selectedMessageId);

    const handleUpdateStatus = async (id: string, status: string) => {
        try {
            await updateStatus({ id, status }).unwrap();
            toast.success('Statut mis à jour');
        } catch (error) {
            toast.error('Erreur lors de la mise à jour');
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Êtes-vous sûr de vouloir supprimer ce message ?')) {
            try {
                await deleteMessage(id).unwrap();
                toast.success('Message supprimé');
                if (selectedMessageId === id) setSelectedMessageId(null);
            } catch (error) {
                toast.error('Erreur lors de la suppression');
            }
        }
    };

    if (isLoading) {
        return (
            <AdminLayout>
                <AdminLoading label="Chargement des messages…" />
            </AdminLayout>
        );
    }

    if (isError) {
        return (
            <AdminLayout>
                <AdminError
                    error={{ message: 'Impossible de charger les messages.', hint: 'Réessayez dans un instant.', retryable: true }}
                    onRetry={() => refetch()}
                />
            </AdminLayout>
        );
    }

    return (
        <AdminLayout>
        <div className="p-4 sm:p-6 lg:p-8 bg-[#FDFCF9] min-h-screen">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-seasons text-[#4B2E05]">CRM & Messages</h1>
                        <p className="text-gray-500 font-seasons text-sm">Gérez les demandes de vos clients</p>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input 
                                type="text" 
                                placeholder="Rechercher..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#357A32] outline-none text-sm w-full sm:w-64"
                            />
                        </div>
                        <select 
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#357A32] outline-none text-sm bg-white"
                        >
                            <option value="all">Tous les statuts</option>
                            <option value="pending">Nouveaux</option>
                            <option value="read">Lus</option>
                            <option value="replied">Répondus</option>
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Liste des messages */}
                    <div className="lg:col-span-5 space-y-4 max-h-[700px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-200">
                        {filteredMessages?.length === 0 ? (
                            <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-gray-200">
                                <Mail className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                <p className="text-gray-500 font-seasons">Aucun message trouvé</p>
                            </div>
                        ) : (
                            filteredMessages?.map((msg) => (
                                <div 
                                    key={msg._id}
                                    onClick={() => setSelectedMessageId(msg._id)}
                                    className={`p-4 rounded-2xl border transition-all cursor-pointer hover:shadow-md ${
                                        selectedMessageId === msg._id 
                                        ? 'bg-white border-[#357A32] shadow-sm' 
                                        : msg.status === 'pending' 
                                            ? 'bg-[#357A32]/5 border-transparent' 
                                            : 'bg-white border-gray-100'
                                    }`}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-2">
                                            {msg.status === 'pending' && <div className="w-2 h-2 rounded-full bg-[#357A32] animate-pulse" />}
                                            <span className="font-bold text-[#4B2E05] text-sm truncate max-w-[150px]">{msg.name}</span>
                                        </div>
                                        <span className="text-[10px] text-gray-400">
                                            {new Date(msg.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 mb-2">
                                        <Tag className="w-3 h-3 text-[#357A32]" />
                                        <span className="text-xs font-medium text-[#357A32] uppercase tracking-wider">{msg.subject}</span>
                                    </div>
                                    <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                                        {msg.message}
                                    </p>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Détail du message */}
                    <div className="lg:col-span-7">
                        {selectedMessage ? (
                            <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-6 sm:p-8 sticky top-8">
                                <div className="flex justify-between items-start mb-8">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-[#FDFCF9] rounded-2xl flex items-center justify-center text-[#4B2E05] border border-gray-100">
                                            <User size={24} />
                                        </div>
                                        <div>
                                            <h2 className="text-xl font-seasons text-[#4B2E05]">{selectedMessage.name}</h2>
                                            <p className="text-gray-500 text-sm">{selectedMessage.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button 
                                            onClick={() => handleDelete(selectedMessage._id)}
                                            className="p-2 text-red-400 hover:bg-red-50 rounded-xl transition-colors"
                                            title="Supprimer"
                                        >
                                            <Trash2 size={20} />
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                                    <div className="p-4 bg-gray-50 rounded-2xl">
                                        <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                                            <Tag size={12} />
                                            <span>Sujet</span>
                                        </div>
                                        <p className="text-[#4B2E05] font-bold text-sm uppercase">{selectedMessage.subject}</p>
                                    </div>
                                    <div className="p-4 bg-gray-50 rounded-2xl">
                                        <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                                            <Calendar size={12} />
                                            <span>Date d'envoi</span>
                                        </div>
                                        <p className="text-[#4B2E05] font-bold text-sm">
                                            {new Date(selectedMessage.createdAt).toLocaleString('fr-FR')}
                                        </p>
                                    </div>
                                </div>

                                <div className="mb-8">
                                    <div className="flex items-center gap-2 text-gray-400 text-xs mb-3 uppercase tracking-widest">
                                        <MessageSquare size={12} />
                                        <span>Message</span>
                                    </div>
                                    <div className="p-6 bg-[#FDFCF9] rounded-2xl border border-gray-50 text-[#4B2E05] text-base leading-relaxed whitespace-pre-wrap italic">
                                        "{selectedMessage.message}"
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-3 pt-6 border-t border-gray-100">
                                    <button 
                                        onClick={() => handleUpdateStatus(selectedMessage._id, 'read')}
                                        disabled={selectedMessage.status === 'read'}
                                        className={`px-6 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${
                                            selectedMessage.status === 'read' 
                                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                                            : 'bg-[#357A32]/10 text-[#357A32] hover:bg-[#357A32] hover:text-white'
                                        }`}
                                    >
                                        <CheckCircle size={18} />
                                        Marquer comme lu
                                    </button>
                                    <button 
                                        onClick={() => handleUpdateStatus(selectedMessage._id, 'replied')}
                                        disabled={selectedMessage.status === 'replied'}
                                        className={`px-6 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${
                                            selectedMessage.status === 'replied' 
                                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                                            : 'bg-[#4B2E05] text-white hover:bg-[#3a2404]'
                                        }`}
                                    >
                                        <Clock size={18} />
                                        Marqué comme répondu
                                    </button>
                                    <a 
                                        href={`mailto:${selectedMessage.email}?subject=Re: ${selectedMessage.subject}`}
                                        className="px-6 py-2.5 bg-[#357A32] text-white rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-[#2d662a] transition-all ml-auto"
                                    >
                                        <Mail size={18} />
                                        Répondre par email
                                    </a>
                                </div>
                            </div>
                        ) : (
                            <div className="h-full min-h-[400px] flex flex-col items-center justify-center bg-white rounded-[2rem] border border-gray-100 border-dashed p-8 text-center">
                                <MessageSquare className="w-16 h-16 text-gray-200 mb-4" />
                                <h3 className="text-xl font-seasons text-gray-400">Sélectionnez un message</h3>
                                <p className="text-gray-300 text-sm max-w-xs mt-2">Cliquez sur un message dans la liste pour voir les détails et répondre.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
        </AdminLayout>
    );
};

export default AdminCRM;
