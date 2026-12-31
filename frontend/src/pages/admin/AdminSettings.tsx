import React, { useState, useRef } from 'react';
import {
  Save,
  Globe,
  Bell,
  Shield,
  Database,
  Truck,
  CreditCard,
  Settings as SettingsIcon,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useGetSettingsQuery, useUpdateSettingsMutation } from '../../state/apiService';
import { Settings } from '../../types';
import { AdminShell } from '../../components/AdminLayout';
import { AdminLoading } from '../../components/admin/AdminState';
import { AdminButton, AdminPageHeader } from '../../components/admin/ui';
import MissingShippingSettings from './MissingShippingSettings';

const AdminSettings: React.FC = () => {
  const [activeTab, setActiveTab] = useState('general');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const { data: serverSettings, isLoading, isError, error, refetch } = useGetSettingsQuery();
  const [updateSettings, { isLoading: isUpdating }] = useUpdateSettingsMutation();
  // Seuls les champs réellement modifiés restent en brouillon. Une nouvelle
  // lecture du serveur actualise les autres champs sans effacer la saisie.
  const [draft, setDraft] = useState<Partial<Settings>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const operationRef = useRef(false);
  const savedAwaitingRead = useRef<Partial<Settings> | null>(null);
  const settings = serverSettings ? { ...serverSettings, ...draft } : null;

  const tabs = [
    { id: 'general', name: 'Général', icon: SettingsIcon },
    { id: 'notifications', name: 'Notifications', icon: Bell },
    { id: 'shipping', name: 'Livraison', icon: Truck },
    { id: 'payment', name: 'Paiement', icon: CreditCard },
    { id: 'seo', name: 'SEO', icon: Globe },
    { id: 'security', name: 'Sécurité', icon: Shield },
  ];

  const activeTabData = tabs.find((t) => t.id === activeTab);

  const handleInputChange = (field: keyof Settings, value: Settings[keyof Settings]) => {
    if (serverSettings) setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const reconcileSaved = (fresh: Settings, saved: Partial<Settings>) => {
    const keys = Object.keys(saved) as (keyof Settings)[];
    const matches = keys.every((key) => Object.is(fresh?.[key], saved[key]));
    // Effacer uniquement ce qui a été relu et n'a pas été modifié depuis
    // l'envoi. Les autres saisies restent visibles pour vérification.
    setDraft((previous) => {
      const next = { ...previous };
      for (const key of keys) {
        if (Object.is(fresh?.[key], saved[key]) && Object.is(next[key], saved[key])) delete next[key];
      }
      return next;
    });
    return matches;
  };

  const reportSavedRead = (fresh: Settings, saved: Partial<Settings>) => {
    if (reconcileSaved(fresh, saved)) {
      toast.success('Paramètres sauvegardés et relus.');
    } else {
      toast.error('Des valeurs relues diffèrent de votre enregistrement. Vérifiez les saisies conservées avant de réenregistrer.');
    }
  };

  const handleRefresh = async () => {
    if (operationRef.current) return;
    operationRef.current = true;
    setIsRefreshing(true);
    try {
      const fresh = await refetch().unwrap();
      setNeedsRefresh(false);
      if (savedAwaitingRead.current) {
        reportSavedRead(fresh, savedAwaitingRead.current);
        savedAwaitingRead.current = null;
      } else if (needsRefresh) {
        toast('Réglages relus. Vérifiez vos saisies avant de les enregistrer.');
      }
    } catch {
      setNeedsRefresh(true);
      toast.error('Relecture impossible. Réessayez avant de sauvegarder.');
    } finally {
      operationRef.current = false;
      setIsRefreshing(false);
    }
  };

  const handleSave = async () => {
    if (!serverSettings || operationRef.current || needsRefresh) return;
    // Ne transmettre que les champs modifiés, jamais le tarif express dont la
    // règle est reportée. Les autres réglages ne sont pas réécrits avec une
    // ancienne lecture du navigateur.
    const changes = Object.fromEntries(Object.entries(draft).filter(([key, value]) =>
      key !== 'expressShippingCost' && !Object.is(value, serverSettings[key as keyof Settings]),
    )) as Partial<Settings>;
    if (!Object.keys(changes).length) {
      setDraft({});
      toast('Aucune modification à enregistrer.');
      return;
    }
    operationRef.current = true;
    setIsSaving(true);
    let saved = false;
    try {
      await updateSettings(changes).unwrap();
      saved = true;
      savedAwaitingRead.current = changes;
      const fresh = await refetch().unwrap();
      setNeedsRefresh(false);
      reportSavedRead(fresh, changes);
      savedAwaitingRead.current = null;
    } catch {
      // Une erreur réseau ne prouve pas que l'écriture a échoué côté serveur.
      // On conserve le brouillon et on impose une relecture avant de réessayer.
      setNeedsRefresh(true);
      toast.error(saved
        ? 'Paramètres enregistrés, mais leur relecture a échoué. Rechargez-les avant de continuer.'
        : 'Enregistrement non confirmé. Rechargez les paramètres avant de réessayer.');
    } finally {
      operationRef.current = false;
      setIsSaving(false);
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
    ariaLabel,
  }: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    ariaLabel?: string;
  }) => (
    <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
      <input
        type="checkbox"
        aria-label={ariaLabel}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only peer"
      />
      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-gray-900"></div>
    </label>
  );

  if (isLoading) {
    return (
      <AdminShell>
        <AdminLoading label="Chargement des réglages…" />
      </AdminShell>
    );
  }

  if (isError) {
    const missing = !serverSettings && !needsRefresh && error && 'status' in error && error.status === 404 &&
      typeof error.data === 'object' && error.data !== null && 'code' in error.data && error.data.code === 'SETTINGS_NOT_CONFIGURED';
    if (missing) return <MissingShippingSettings saving={isUpdating} onCreate={async (values) => {
      await updateSettings(values).unwrap();
      toast.success('Tarifs enregistrés. Vérifiez les autres paramètres.');
    }} />;
    return <AdminShell>
      <div role="alert" className="space-y-4 rounded-2xl border border-red-200 bg-white p-6">
        <p>Impossible de charger les paramètres. Aucune valeur par défaut ne sera enregistrée.</p>
        {needsRefresh && <p>La dernière sauvegarde ou sa relecture n’a pas pu être confirmée. Les saisies sont conservées jusqu’à la prochaine lecture.</p>}
        <button type="button" onClick={handleRefresh} disabled={isSaving || isRefreshing} className="rounded-lg bg-gray-900 px-5 py-3 text-white disabled:opacity-50">
          {isRefreshing ? 'Relecture…' : 'Réessayer'}
        </button>
      </div>
    </AdminShell>;
  }

  if (!serverSettings || !settings) return <AdminShell><AdminLoading label="Chargement des réglages…" /></AdminShell>;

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
                disabled={isUpdating || isLoading || isSaving || isRefreshing || needsRefresh}
                icon={
                  isSaving || isUpdating ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )
                }
              >
                {isSaving || isUpdating ? 'Sauvegarde et relecture…' : 'Sauvegarder'}
              </AdminButton>
            }
          />
        </div>
        <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Les préférences enregistrées ne prouvent pas à elles seules l’activation des paiements, des notifications ou des fonctions de sécurité ; leur fonctionnement doit être vérifié séparément.
        </p>
        {needsRefresh && (
          <div role="alert" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p>La dernière sauvegarde ou sa relecture n’a pas pu être confirmée. Rechargez les réglages avant de réessayer ; vos saisies sont conservées.</p>
            <button type="button" onClick={handleRefresh} disabled={isSaving || isRefreshing} className="rounded-lg bg-gray-900 px-4 py-2 text-white disabled:opacity-50">
              {isRefreshing ? 'Relecture…' : 'Recharger les réglages'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
          {/* Mobile Tab Selector (visible < lg) */}
          <div className="lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-full flex items-center justify-between bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3 text-left"
            >
              <div className="flex items-center">
                {activeTabData && (
                  <activeTabData.icon className="h-5 w-5 mr-3 text-gray-900" />
                )}
                <span className="font-medium text-gray-900 text-sm sm:text-base">
                  {activeTabData?.name}
                </span>
              </div>
              <ChevronDown
                className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${
                  mobileMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Mobile Dropdown */}
            {mobileMenuOpen && (
              <div className="mt-2 bg-white rounded-2xl shadow-lg overflow-hidden border border-gray-100">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => handleTabChange(tab.id)}
                    className={`w-full flex items-center px-4 py-3 text-left text-sm sm:text-base transition-colors ${
                      activeTab === tab.id
                        ? 'bg-gray-900 text-white border-l-4 border-gray-900'
                        : 'text-gray-700 hover:bg-gray-50 border-l-4 border-transparent'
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
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 xl:p-6 sticky top-8">
              <nav className="space-y-1.5">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center px-3 xl:px-4 py-2.5 xl:py-3 text-left rounded-lg transition-colors text-sm xl:text-base ${
                      activeTab === tab.id
                        ? 'bg-gray-900 text-white font-semibold'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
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
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6">
              {/* General Settings */}
              {activeTab === 'general' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 sm:mb-6">
                    Paramètres Généraux
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                      <div>
                        <label htmlFor="settings-site-name" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                          Nom du site
                        </label>
                        <input
                          id="settings-site-name"
                          type="text"
                          value={settings.siteName}
                          onChange={(e) =>
                            handleInputChange('siteName', e.target.value)
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label htmlFor="settings-contact-email" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                          Email de contact
                        </label>
                        <input
                          id="settings-contact-email"
                          type="email"
                          value={settings.contactEmail}
                          onChange={(e) =>
                            handleInputChange('contactEmail', e.target.value)
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="settings-site-description" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                        Description du site
                      </label>
                      <textarea
                        id="settings-site-description"
                        rows={3}
                        value={settings.siteDescription}
                        onChange={(e) =>
                          handleInputChange('siteDescription', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                      <div>
                        <label htmlFor="settings-contact-phone" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                          Téléphone
                        </label>
                        <input
                          id="settings-contact-phone"
                          type="tel"
                          value={settings.contactPhone}
                          onChange={(e) =>
                            handleInputChange('contactPhone', e.target.value)
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <p className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">Logo du site</p>
                        <p className="text-sm text-gray-600">La modification du logo n’est pas disponible depuis ces paramètres.</p>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="settings-address" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                        Adresse
                      </label>
                      <input
                        id="settings-address"
                        type="text"
                        value={settings.address}
                        onChange={(e) =>
                          handleInputChange('address', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Notifications */}
              {activeTab === 'notifications' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 sm:mb-6">
                    Notifications
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-medium text-gray-900">
                          Notifications par email
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                          Recevoir les notifications importantes par email
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={settings.emailNotifications}
                        onChange={(val) =>
                          handleInputChange('emailNotifications', val)
                        }
                      />
                    </div>

                    <div className="border-t border-gray-100"></div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-medium text-gray-900">
                          Notifications de commandes
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                          Être notifié des nouvelles commandes
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={settings.orderNotifications}
                        onChange={(val) =>
                          handleInputChange('orderNotifications', val)
                        }
                      />
                    </div>

                    <div className="border-t border-gray-100"></div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-medium text-gray-900">
                          Alertes de stock
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                          Être alerté quand les stocks sont bas
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={settings.stockAlerts}
                        onChange={(val) =>
                          handleInputChange('stockAlerts', val)
                        }
                      />
                    </div>

                    <div className="border-t border-gray-100"></div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-medium text-gray-900">
                          Newsletter
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                          Indicateur enregistré uniquement : il ne contrôle pas les demandes de contact et n’active aucun service d’abonnement ou de désinscription.
                        </p>
                      </div>
                      <ToggleSwitch
                        ariaLabel="Indicateur newsletter non relié"
                        checked={settings.newsletterEnabled}
                        onChange={(val) =>
                          handleInputChange('newsletterEnabled', val)
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Shipping */}
              {activeTab === 'shipping' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 sm:mb-6">
                    Paramètres de Livraison
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                      <div>
                        <label htmlFor="free-shipping-threshold" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                          Seuil livraison gratuite (DT)
                        </label>
                        <input
                          id="free-shipping-threshold"
                          type="number"
                          min="0"
                          step="0.001"
                          value={settings.freeShippingThreshold}
                          onChange={(e) =>
                            handleInputChange(
                              'freeShippingThreshold',
                              parseFloat(e.target.value)
                            )
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label htmlFor="standard-shipping-cost" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                          Livraison standard (DT)
                        </label>
                        <input
                          id="standard-shipping-cost"
                          type="number"
                          min="0"
                          step="0.001"
                          value={settings.standardShippingCost}
                          onChange={(e) =>
                            handleInputChange(
                              'standardShippingCost',
                              parseFloat(e.target.value)
                            )
                          }
                          className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                        />
                      </div>
                      <div className="sm:col-span-2 md:col-span-1">
                        <p className="text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">Tarif express enregistré (information)</p>
                        <p className="rounded-xl bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900">
                          {settings.expressShippingCost == null ? 'Non renseigné' : `${settings.expressShippingCost} DT`}
                        </p>
                        <p className="mt-2 text-xs text-gray-600">L’express reste indisponible au paiement ; sa règle sera décidée ultérieurement.</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment */}
              {activeTab === 'payment' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 sm:mb-6">
                    Méthodes de Paiement
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center min-w-0">
                        <CreditCard className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400 mr-2 sm:mr-3 shrink-0" />
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-medium text-gray-900">
                            Cartes de crédit
                          </h3>
                          <p className="text-xs sm:text-sm text-gray-500 mt-0.5 truncate">
                            Visa, MasterCard, American Express
                          </p>
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={settings.acceptCreditCards}
                        onChange={(val) =>
                          handleInputChange('acceptCreditCards', val)
                        }
                      />
                    </div>

                    <div className="border-t border-gray-100"></div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center min-w-0">
                        <div className="h-4 w-4 sm:h-5 sm:w-5 bg-gray-900 rounded mr-2 sm:mr-3 shrink-0"></div>
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-medium text-gray-900">
                            PayPal
                          </h3>
                          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                            Paiement sécurisé via PayPal
                          </p>
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={settings.acceptPaypal}
                        onChange={(val) =>
                          handleInputChange('acceptPaypal', val)
                        }
                      />
                    </div>

                    <div className="border-t border-gray-100"></div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center min-w-0">
                        <Database className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400 mr-2 sm:mr-3 shrink-0" />
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-medium text-gray-900">
                            Virement bancaire
                          </h3>
                          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                            Paiement par virement
                          </p>
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={settings.acceptBankTransfer}
                        onChange={(val) =>
                          handleInputChange('acceptBankTransfer', val)
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SEO */}
              {activeTab === 'seo' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 sm:mb-6">
                    Référencement SEO
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                        Titre Meta
                      </label>
                      <input
                        type="text"
                        value={settings.metaTitle}
                        onChange={(e) =>
                          handleInputChange('metaTitle', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                      <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                        Recommandé : 50-60 caractères
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                        Description Meta
                      </label>
                      <textarea
                        rows={3}
                        value={settings.metaDescription}
                        onChange={(e) =>
                          handleInputChange('metaDescription', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                      <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                        Recommandé : 150-160 caractères
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                        Mots-clés
                      </label>
                      <input
                        type="text"
                        value={settings.metaKeywords}
                        onChange={(e) =>
                          handleInputChange('metaKeywords', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all"
                      />
                      <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                        Séparez les mots-clés par des virgules
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Security */}
              {activeTab === 'security' && (
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 sm:mb-6">
                    Sécurité
                  </h2>
                  <div className="space-y-4 sm:space-y-6">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-medium text-gray-900">
                          Authentification à deux facteurs
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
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

                    <div className="border-t border-gray-100"></div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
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
                        className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all bg-white"
                      >
                        <option value={15}>15 minutes</option>
                        <option value={30}>30 minutes</option>
                        <option value={60}>1 heure</option>
                        <option value={120}>2 heures</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5 sm:mb-2">
                        Politique de mot de passe
                      </label>
                      <select
                        value={settings.passwordPolicy}
                        onChange={(e) =>
                          handleInputChange('passwordPolicy', e.target.value)
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl bg-white text-gray-900 focus:border-gray-400 focus:ring-4 focus:ring-gray-900/5 outline-none transition-all bg-white"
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
