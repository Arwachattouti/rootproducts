import React, { useState, useEffect } from 'react';
import {
  Save,
  Upload,
  Globe,
  Bell,
  Shield,
  Truck,
  CreditCard,
  Settings as SettingsIcon,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useGetSettingsQuery, useUpdateSettingsMutation } from '../../state/apiService';
import { Settings } from '../../types';
import { company } from '../../config/company';
import { AdminShell } from '../../components/AdminLayout';
import { AdminLoading } from '../../components/admin/AdminState';
import { AdminButton, AdminPageHeader } from '../../components/admin/ui';

/**
 * P2-8 : état réel des canaux d'envoi, tel que le serveur le constate.
 * L'écran n'affiche plus d'interrupteurs pour l'e-mail, les commandes ou les
 * alertes de stock : aucun service ne les lit. Les remplacer par un état
 * observable est la seule version honnête.
 */
interface NotificationChannelStatus {
  configured: boolean;
  missing: string[];
  behaviour: string;
}

interface NotificationStatusResponse {
  email: NotificationChannelStatus;
  sms: NotificationChannelStatus;
  togglesEffective: boolean;
}

const AdminSettings: React.FC = () => {
  const [activeTab, setActiveTab] = useState('general');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const { data: serverSettings, isLoading } = useGetSettingsQuery();
  const [notifications, setNotifications] = useState<NotificationStatusResponse | null>(null);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [updateSettings, { isLoading: isUpdating }] = useUpdateSettingsMutation();

  const [settings, setSettings] = useState<Settings>({
    // General Settings
    siteName: 'ROOT history',
    siteDescription: 'Mloukhia authentique tunisienne',
    contactEmail: company.contactEmail,
    contactPhone: company.contactPhone,
    address: company.address,

    // Notifications (l'état réel des canaux est lu sur le serveur, P2-8)
    newsletterEnabled: true,

    // Shipping
    freeShippingThreshold: 25,
    standardShippingCost: 5,
    expressShippingCost: 10,

    // Payment
    acceptCreditCards: true,
    acceptPaypal: false,
    acceptBankTransfer: true,

    // SEO
    metaTitle: 'ROOT history - Mloukhia Authentique Tunisienne',
    metaDescription:
      'Découvrez notre mloukhia premium, cultivée selon les traditions ancestrales tunisiennes.',
    metaKeywords: 'mloukhia, tunisie, bio, authentique, tradition',

    // Security
    twoFactorAuth: false,
    sessionTimeout: 30,
    passwordPolicy: 'medium',
  });

  useEffect(() => {
    if (serverSettings) {
      setSettings(serverSettings);
    }
  }, [serverSettings]);

  // État des canaux, chargé à l'ouverture de l'onglet Notifications.
  useEffect(() => {
    if (activeTab !== 'notifications' || notifications) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/settings/notifications', { credentials: 'include' });
        if (!response.ok) {
          if (!cancelled) setNotificationsError('État des notifications indisponible.');
          return;
        }
        const body = (await response.json()) as NotificationStatusResponse;
        if (!cancelled) {
          setNotifications(body);
          setNotificationsError(null);
        }
      } catch {
        if (!cancelled) setNotificationsError('État des notifications indisponible.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, notifications]);

  // Load Cloudinary widget script
  useEffect(() => {
    if (!window.cloudinary) {
      const script = document.createElement('script');
      script.src = 'https://widget.cloudinary.com/v2.0/global/all.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  const openCloudinaryWidget = () => {
    if (window.cloudinary) {
      const widget = window.cloudinary.createUploadWidget(
        { cloudName: 'dxk2lvcjy', uploadPreset: 'Root_products' },
        (error, result) => {
          const logoUrl = result?.info?.secure_url;
          if (!error && result?.event === 'success' && logoUrl) {
            handleInputChange('logoUrl', logoUrl);
            toast.success('Logo mis à jour avec succès !');
          }
        }
      );
      widget.open();
    } else {
      toast.error('Widget Cloudinary non chargé.');
    }
  };

  const tabs = [
    { id: 'general', name: 'Général', icon: SettingsIcon },
    { id: 'notifications', name: 'Notifications', icon: Bell },
    { id: 'shipping', name: 'Livraison', icon: Truck },
    { id: 'payment', name: 'Paiement', icon: CreditCard },
    { id: 'seo', name: 'SEO', icon: Globe },
    { id: 'security', name: 'Sécurité', icon: Shield },
  ];

  const activeTabData = tabs.find((t) => t.id === activeTab);

  const handleInputChange = (field: string, value: string | number | boolean) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    try {
      await updateSettings(settings).unwrap();
      toast.success('Paramètres sauvegardés avec succès !');
    } catch (error) {
      const detail = (error as { data?: { message?: string } })?.data?.message;
      toast.error(detail || 'Erreur lors de la sauvegarde des paramètres.');
    }
  };

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  // Toggle switch component for reusability
  const ToggleSwitch = ({
    checked,
    onChange,
  }: {
    checked: boolean;
    onChange: (checked: boolean) => void;
  }) => (
    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only peer"
      />
      <div className="w-11 h-6 bg-ink-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-ink-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-gray-900"></div>
    </label>
  );

  if (isLoading) {
    return (
      <AdminShell>
        <AdminLoading label="Chargement des réglages…" />
      </AdminShell>
    );
  }

  return (
    <AdminShell>
    <div className="space-y-6">
        {/* En-tête normalisé (identique aux autres écrans du back-office) */}
        <div className="mb-4 sm:mb-6 lg:mb-8">
          <AdminPageHeader
            title="Paramètres"
            description="Configurez votre boutique en ligne : identité, livraison, paiement, SEO et sécurité."
            actions={
              <AdminButton
                onClick={handleSave}
                disabled={isUpdating || isLoading}
                icon={
                  isUpdating ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )
                }
              >
                {isUpdating ? 'Sauvegarde…' : 'Sauvegarder'}
              </AdminButton>
            }
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
          {/* Mobile Tab Selector (visible < lg) */}
          <div className="lg:hidden">
            <button type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-full flex items-center justify-between bg-white rounded-[14px] border border-ink-100 shadow-sm px-4 py-3 text-left"
            >
              <div className="flex items-center">
                {activeTabData && (
                  <activeTabData.icon className="h-5 w-5 mr-3 text-ink-950" />
                )}
                <span className="font-medium text-ink-950 text-sm sm:text-base">
                  {activeTabData?.name}
                </span>
              </div>
              <ChevronDown
                className={`h-5 w-5 text-ink-500 transition-transform duration-200 ${
                  mobileMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Mobile Dropdown */}
            {mobileMenuOpen && (
              <div className="mt-2 bg-white rounded-[14px] shadow-lg overflow-hidden border border-ink-100">
                {tabs.map((tab) => (
                  <button type="button"
                    key={tab.id}
                    onClick={() => handleTabChange(tab.id)}
                    className={`w-full flex items-center px-4 py-3 text-left text-sm sm:text-base transition-colors ${
                      activeTab === tab.id
                        ? 'bg-gray-900 text-white border-l-4 border-gray-900'
                        : 'text-ink-800 hover:bg-ink-50 border-l-4 border-transparent'
                    }`}
                  >
                    <tab.icon className="h-4 w-4 sm:h-5 sm:w-5 mr-3" />
                    {tab.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Desktop Sidebar (visible >= lg) */}
          <div className="hidden lg:block lg:col-span-1">
            <div className="bg-white rounded-[14px] border border-ink-100 shadow-sm p-4 xl:p-6 sticky top-8">
              <nav className="space-y-1.5">
                {tabs.map((tab) => (
                  <button type="button"
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center px-3 xl:px-4 py-2.5 xl:py-3 text-left rounded-lg transition-colors text-sm xl:text-base ${
                      activeTab === tab.id
                        ? 'bg-gray-900 text-white font-semibold'
                        : 'text-ink-700 hover:bg-ink-100 hover:text-ink-950'
                    }`}
                  >
                    <tab.icon className="h-4 w-4 xl:h-5 xl:w-5 mr-2.5 xl:mr-3 shrink-0" />
                    <span className="truncate">{tab.name}</span>
                  </button>
                ))}
              </nav>
            </div>
          </div>

          {/* Content */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-[14px] border border-ink-100 shadow-sm p-5 sm:p-6">
              {/* General Settings */}
              {activeTab === 'general' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-ink-950 mb-4 sm:mb-6">
                    Paramètres Généraux
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                          Nom du site
                        </label>
                        <input
                          type="text"
                          value={settings.siteName}
                          onChange={(e) =>
                            handleInputChange('siteName', e.target.value)
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                          Email de contact
                        </label>
                        <input
                          type="email"
                          value={settings.contactEmail}
                          onChange={(e) =>
                            handleInputChange('contactEmail', e.target.value)
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                        Description du site
                      </label>
                      <textarea
                        rows={3}
                        value={settings.siteDescription}
                        onChange={(e) =>
                          handleInputChange('siteDescription', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                          Téléphone
                        </label>
                        <input
                          type="tel"
                          value={settings.contactPhone}
                          onChange={(e) =>
                            handleInputChange('contactPhone', e.target.value)
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                          Logo du site
                        </label>
                        <div className="flex items-center space-x-3 sm:space-x-4">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-ink-100 rounded-[10px] flex items-center justify-center shrink-0">
                            <span className="text-ink-950 font-bold text-sm sm:text-base">
                              R
                            </span>
                          </div>
                          <button type="button"
                            onClick={openCloudinaryWidget}
                            className="flex items-center px-3 sm:px-4 py-2 border border-ink-300 rounded-lg hover:bg-ink-50 text-sm sm:text-base transition-colors"
                          >
                            <Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
                            Changer
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                        Adresse
                      </label>
                      <input
                        type="text"
                        value={settings.address}
                        onChange={(e) =>
                          handleInputChange('address', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Notifications — état réel, aucun interrupteur inopérant (P2-8) */}
              {activeTab === 'notifications' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-ink-950 mb-2">
                    Notifications
                  </h2>
                  <p className="text-xs sm:text-sm text-ink-500 mb-4 sm:mb-6">
                    Ces états sont lus sur le serveur, pas déclarés ici. Les anciens
                    interrupteurs « e-mail », « commandes » et « alertes de stock »
                    n’étaient lus par aucun service : ils sont retirés plutôt que
                    laissés en place avec un effet inexistant.
                  </p>

                  {notificationsError ? (
                    <p role="alert" className="text-xs sm:text-sm text-rose-700">
                      {notificationsError} Rechargez la page pour réessayer.
                    </p>
                  ) : !notifications ? (
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-ink-500">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Lecture de l’état des canaux…
                    </div>
                  ) : (
                    <div className="space-y-4 sm:space-y-6">
                      {([
                        { key: 'email', label: 'E-mail transactionnel', channel: notifications.email },
                        { key: 'sms', label: 'SMS', channel: notifications.sms },
                      ] as const).map(({ key, label, channel }) => (
                        <div key={key} className="border-t border-ink-100 pt-4 first:border-t-0 first:pt-0">
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="text-xs sm:text-sm font-medium text-ink-950">{label}</h3>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                channel.configured
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {channel.configured ? 'Configuré' : 'Non configuré'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs sm:text-sm text-ink-500">{channel.behaviour}</p>
                          {channel.missing.length > 0 && (
                            <p className="mt-1 text-[11px] text-ink-400">
                              Variables serveur manquantes : {channel.missing.join(', ')}
                            </p>
                          )}
                        </div>
                      ))}

                      <div className="border-t border-ink-100 pt-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-xs sm:text-sm font-medium text-ink-950">
                              Newsletter
                            </h3>
                            <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
                              Permettre les inscriptions à la newsletter
                            </p>
                          </div>
                          <ToggleSwitch
                            checked={settings.newsletterEnabled}
                            onChange={(val) => handleInputChange('newsletterEnabled', val)}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Shipping */}
              {activeTab === 'shipping' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-ink-950 mb-2">
                    Paramètres de livraison
                  </h2>
                  <p className="text-xs sm:text-sm text-ink-500 mb-4 sm:mb-6">
                    Ces trois montants pilotent l’affichage public (fiche produit, panier) et le
                    montant réellement enregistré sur la commande. L’express est proposé au client
                    comme un second choix, sans seuil de gratuité.
                  </p>
                  <div className="space-y-4 sm:space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                          Seuil livraison gratuite (DT)
                        </label>
                        <input
                          type="number"
                          value={settings.freeShippingThreshold}
                          onChange={(e) =>
                            handleInputChange(
                              'freeShippingThreshold',
                              parseFloat(e.target.value)
                            )
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                          Livraison standard (DT)
                        </label>
                        <input
                          type="number"
                          value={settings.standardShippingCost}
                          onChange={(e) =>
                            handleInputChange(
                              'standardShippingCost',
                              parseFloat(e.target.value)
                            )
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                      <div className="sm:col-span-2 md:col-span-1">
                        <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                          Livraison express (DT)
                        </label>
                        <input
                          type="number"
                          value={settings.expressShippingCost}
                          onChange={(e) =>
                            handleInputChange(
                              'expressShippingCost',
                              parseFloat(e.target.value)
                            )
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment */}
              {activeTab === 'payment' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-ink-950 mb-2">Méthodes de paiement</h2>
                  <p className="text-xs sm:text-sm text-ink-500 mb-4 sm:mb-6">
                    Cet écran décrit ce que le client voit réellement au tunnel de commande.
                    Un moyen de paiement n’est affiché que s’il est réellement encaissable.
                  </p>
                  <div className="space-y-4 sm:space-y-6">
                    {/* Paiement à la livraison : le seul moyen réellement actif */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center min-w-0">
                        <Truck className="h-4 w-4 sm:h-5 sm:w-5 text-ink-400 mr-2 sm:mr-3 shrink-0" />
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-medium text-ink-950">
                            Paiement à la livraison
                          </h3>
                          <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
                            Actif — encaissement en espèces par le livreur
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-ink-700">
                        Actif
                      </span>
                    </div>

                    <div className="border-t border-ink-100"></div>

                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start min-w-0">
                        <CreditCard className="h-4 w-4 sm:h-5 sm:w-5 text-ink-400 mr-2 sm:mr-3 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-medium text-ink-950">
                            Paiement en ligne
                          </h3>
                          <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
                            Non proposé : aucun prestataire (Paymee) n’est configuré. Le tunnel
                            n’affiche donc jamais de paiement par carte, PayPal ou virement, même
                            si l’interrupteur historique était activé.
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-ink-700">
                        Non configuré
                      </span>
                    </div>

                    <div className="rounded-[10px] border border-ink-100 bg-gray-50 p-3.5">
                      <p className="text-xs text-ink-600 leading-relaxed">
                        Les interrupteurs « Cartes de crédit », « PayPal » et « Virement bancaire »
                        ont été retirés : ils n’avaient aucun effet sur le tunnel et laissaient croire
                        à des moyens de paiement disponibles. Pour activer le paiement en ligne, il
                        faut d’abord des identifiants Paymee et un branchement du tunnel — à traiter
                        comme un chantier séparé.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* SEO */}
              {activeTab === 'seo' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-ink-950 mb-4 sm:mb-6">
                    Référencement SEO
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                        Titre Meta
                      </label>
                      <input
                        type="text"
                        value={settings.metaTitle}
                        onChange={(e) =>
                          handleInputChange('metaTitle', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                      <p className="text-[10px] sm:text-xs text-ink-500 mt-1">
                        Recommandé : 50-60 caractères
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                        Description Meta
                      </label>
                      <textarea
                        rows={3}
                        value={settings.metaDescription}
                        onChange={(e) =>
                          handleInputChange('metaDescription', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                      <p className="text-[10px] sm:text-xs text-ink-500 mt-1">
                        Recommandé : 150-160 caractères
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                        Mots-clés
                      </label>
                      <input
                        type="text"
                        value={settings.metaKeywords}
                        onChange={(e) =>
                          handleInputChange('metaKeywords', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                      <p className="text-[10px] sm:text-xs text-ink-500 mt-1">
                        Séparez les mots-clés par des virgules
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Security */}
              {activeTab === 'security' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-ink-950 mb-4 sm:mb-6">
                    Sécurité
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-medium text-ink-950">
                          Authentification à deux facteurs
                        </h3>
                        <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
                          Sécurité renforcée pour les comptes admin
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={settings.twoFactorAuth}
                        onChange={(val) =>
                          handleInputChange('twoFactorAuth', val)
                        }
                      />
                    </div>

                    <div className="border-t border-ink-100"></div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                        Timeout de session (minutes)
                      </label>
                      <select
                        value={settings.sessionTimeout}
                        onChange={(e) =>
                          handleInputChange(
                            'sessionTimeout',
                            parseInt(e.target.value)
                          )
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all bg-white"
                      >
                        <option value={15}>15 minutes</option>
                        <option value={30}>30 minutes</option>
                        <option value={60}>1 heure</option>
                        <option value={120}>2 heures</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-ink-800 mb-1.5 sm:mb-2">
                        Politique de mot de passe
                      </label>
                      <select
                        value={settings.passwordPolicy}
                        onChange={(e) =>
                          handleInputChange('passwordPolicy', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-ink-200 rounded-[10px] bg-white text-ink-950 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all bg-white"
                      >
                        <option value="low">Faible (6 caractères min)</option>
                        <option value="medium">
                          Moyenne (8 caractères, majuscules/minuscules)
                        </option>
                        <option value="high">
                          Forte (12 caractères, caractères spéciaux)
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
};

export default AdminSettings;
