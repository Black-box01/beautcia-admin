'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { ConfirmDialog, AlertDialog } from '@/components/ui/confirm-dialog';
import {
  Globe, Save, Plus, Trash2, Edit3, Upload, X,
  Settings, Layout, Star, BarChart3, Image as ImageIcon,
  Users, Share2, CheckCircle, Loader2
} from 'lucide-react';

// ─── Tab Definitions ──────────────────────────────────────────────
const TABS = [
  { id: 'general', label: 'General', icon: Settings },
  { id: 'hero', label: 'Hero', icon: Layout },
  { id: 'features', label: 'Features', icon: Star },
  { id: 'how_it_works', label: 'How It Works', icon: BarChart3 },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
  { id: 'showcase', label: 'Showcase', icon: ImageIcon },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'social_footer', label: 'Social & Footer', icon: Share2 },
];

// ─── Types ─────────────────────────────────────────────────────────
interface SiteSettingItem {
  id: string;
  group: string;
  key: string;
  value: string | null;
  label: string | null;
  type: string;
  order: number;
}

interface ContentItemData {
  id: string;
  section: string;
  order: number;
  data: Record<string, any>;
  isActive: boolean;
}

// ─── Helper: Get setting value ─────────────────────────────────────
function getSettingValue(
  settings: Record<string, SiteSettingItem[]>,
  group: string,
  key: string,
): string {
  const groupSettings = settings[group] || [];
  const setting = groupSettings.find((s) => s.key === key);
  return setting?.value || '';
}

// ─── Main Page ─────────────────────────────────────────────────────
export default function WebsiteContentPage() {
  const [activeTab, setActiveTab] = useState('general');
  const queryClient = useQueryClient();

  const [seedSuccess, setSeedSuccess] = useState(false);

  // Fetch all content
  const { data: contentData, isLoading } = useQuery({
    queryKey: ['site-content'],
    queryFn: async () => {
      const res = await apiClient.get('/site-content');
      return res.data.data as {
        settings: Record<string, SiteSettingItem[]>;
        items: Record<string, ContentItemData[]>;
      };
    },
  });

  const settings = contentData?.settings || {};
  const items = contentData?.items || {};

  // Mutations
  const updateSettingsMutation = useMutation({
    mutationFn: async (data: { settings: { group: string; key: string; value: string }[] }) => {
      const res = await apiClient.put('/site-content/settings', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-content'] });
    },
  });

  const createItemMutation = useMutation({
    mutationFn: async (data: { section: string; order: number; data: Record<string, any>; isActive?: boolean }) => {
      const res = await apiClient.post('/site-content/items', data);
      return res.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['site-content'] }),
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiClient.put(`/site-content/items/${id}`, data);
      return res.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['site-content'] }),
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/site-content/items/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['site-content'] }),
  });

  const seedMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post('/site-content/seed');
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-content'] });
      setSeedSuccess(true);
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-[#B28B53]" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Website Content
          </h1>
          <p className="text-sm text-[#5f5e5e] mt-1">
            Manage all content displayed on the Beautcia website
          </p>
        </div>
        <div className="flex gap-3">
          {(!contentData || (Object.keys(settings).length === 0 && Object.keys(items).length === 0)) && (
            <Button
              variant="outline"
              onClick={() => seedMutation.mutate()}
              disabled={seedMutation.isPending}
            >
              {seedMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
              Load Defaults
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 overflow-x-auto pb-2 border-b border-[#e2dfde]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-semibold uppercase tracking-wide whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-[#B28B53] text-white shadow-sm'
                  : 'text-[#5f5e5e] hover:bg-[#f0ebe4] hover:text-[#795825]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-xl border border-[#e2dfde] p-6 shadow-sm">
        {(activeTab === 'general' || activeTab === 'hero') && (
          <SettingsTab
            settings={settings}
            activeTab={activeTab}
            onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
            isSaving={updateSettingsMutation.isPending}
          />
        )}
        {activeTab === 'social_footer' && (
          <SocialFooterTab
            settings={settings}
            onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
            isSaving={updateSettingsMutation.isPending}
          />
        )}
        {(activeTab === 'features' || activeTab === 'how_it_works' || activeTab === 'stats' || activeTab === 'showcase' || activeTab === 'team') && (
          <ContentItemsTab
            section={activeTab}
            items={items[activeTab] || []}
            onCreate={(data) => createItemMutation.mutate({ section: activeTab, ...data })}
            onUpdate={(id, data) => updateItemMutation.mutate({ id, data })}
            onDelete={(id) => deleteItemMutation.mutate(id)}
            isCreating={createItemMutation.isPending}
            sectionConfig={getSectionConfig(activeTab)}
          />
        )}
      </div>

      {/* Save notification */}
      <AlertDialog
        isOpen={updateSettingsMutation.isSuccess || createItemMutation.isSuccess || updateItemMutation.isSuccess || deleteItemMutation.isSuccess}
        onClose={() => {
          updateSettingsMutation.reset();
          createItemMutation.reset();
          updateItemMutation.reset();
          deleteItemMutation.reset();
        }}
        title="Success"
        message="Changes saved successfully"
        variant="success"
      />

      {/* Seed success */}
      <AlertDialog
        isOpen={seedSuccess}
        onClose={() => setSeedSuccess(false)}
        title="Success"
        message="Default content loaded successfully"
        variant="success"
      />
    </div>
  );
}

// ─── Section Config ────────────────────────────────────────────────
function getSectionConfig(section: string) {
  const configs: Record<string, { title: string; fields: { key: string; label: string; type: 'text' | 'textarea' | 'number' | 'image' }[] }> = {
    features: {
      title: 'Feature',
      fields: [
        { key: 'title', label: 'Title', type: 'text' },
        { key: 'description', label: 'Description', type: 'textarea' },
        { key: 'icon', label: 'Icon', type: 'text' },
      ],
    },
    how_it_works: {
      title: 'Step',
      fields: [
        { key: 'title', label: 'Title', type: 'text' },
        { key: 'description', label: 'Description', type: 'textarea' },
        { key: 'stepNumber', label: 'Step Number', type: 'number' },
      ],
    },
    stats: {
      title: 'Stat',
      fields: [
        { key: 'value', label: 'Value', type: 'text' },
        { key: 'label', label: 'Label', type: 'text' },
        { key: 'suffix', label: 'Suffix', type: 'text' },
      ],
    },
    showcase: {
      title: 'Showcase Item',
      fields: [
        { key: 'imageUrl', label: 'Image URL', type: 'image' },
        { key: 'label', label: 'Label', type: 'text' },
      ],
    },
    team: {
      title: 'Team Member',
      fields: [
        { key: 'name', label: 'Name', type: 'text' },
        { key: 'role', label: 'Role', type: 'text' },
        { key: 'bio', label: 'Bio', type: 'textarea' },
        { key: 'imageUrl', label: 'Photo', type: 'image' },
      ],
    },
  };
  return configs[section] || { title: 'Item', fields: [] };
}

// ─── Settings Tab (General, Hero) ──────────────────────────────────
function SettingsTab({
  settings,
  activeTab,
  onSave,
  isSaving,
}: {
  settings: Record<string, SiteSettingItem[]>;
  activeTab: string;
  onSave: (updates: { group: string; key: string; value: string }[]) => void;
  isSaving: boolean;
}) {
  const groupSettings = settings[activeTab] || [];
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  useEffect(() => {
    const values: Record<string, string> = {};
    for (const s of groupSettings) {
      values[s.key] = s.value || '';
    }
    setFormValues(values);
  }, [activeTab, groupSettings.length]);

  const handleSave = () => {
    const updates = Object.entries(formValues).map(([key, value]) => ({
      group: activeTab,
      key,
      value,
    }));
    onSave(updates);
  };

  // Define field order and labels for each settings group
  const fieldDefs: Record<string, { key: string; label: string; type: 'text' | 'textarea' }[]> = {
    general: [
      { key: 'siteName', label: 'Site Name', type: 'text' },
      { key: 'siteTagline', label: 'Site Tagline', type: 'text' },
      { key: 'siteDescription', label: 'Site Description', type: 'textarea' },
      { key: 'supportEmail', label: 'Support Email', type: 'text' },
      { key: 'supportPhone', label: 'Support Phone', type: 'text' },
      { key: 'supportWhatsApp', label: 'Support WhatsApp', type: 'text' },
      { key: 'businessHours', label: 'Business Hours', type: 'text' },
    ],
    hero: [
      { key: 'headline', label: 'Headline', type: 'text' },
      { key: 'subheadline', label: 'Subheadline', type: 'text' },
      { key: 'ctaText', label: 'CTA Button Text', type: 'text' },
      { key: 'ctaSubtext', label: 'CTA Subtext', type: 'text' },
    ],
  };

  const fields = fieldDefs[activeTab] || [];

  return (
    <div>
      <h2 className="text-lg font-bold text-[#0b1c30] mb-4 capitalize">{activeTab} Settings</h2>
      <div className="space-y-4 max-w-2xl">
        {fields.map((field) => (
          <div key={field.key}>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">{field.label}</label>
            {field.type === 'textarea' ? (
              <Textarea
                value={formValues[field.key] || ''}
                onChange={(e) => setFormValues({ ...formValues, [field.key]: e.target.value })}
                rows={3}
              />
            ) : (
              <Input
                value={formValues[field.key] || ''}
                onChange={(e) => setFormValues({ ...formValues, [field.key]: e.target.value })}
              />
            )}
          </div>
        ))}
      </div>
      <div className="mt-6">
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}

// ─── Social & Footer Tab ───────────────────────────────────────────
function SocialFooterTab({
  settings,
  onSave,
  isSaving,
}: {
  settings: Record<string, SiteSettingItem[]>;
  onSave: (updates: { group: string; key: string; value: string }[]) => void;
  isSaving: boolean;
}) {
  const socialSettings = settings['social'] || [];
  const footerSettings = settings['footer'] || [];
  const ctaSettings = settings['cta'] || [];
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  useEffect(() => {
    const values: Record<string, string> = {};
    for (const s of [...socialSettings, ...footerSettings, ...ctaSettings]) {
      values[`${s.group}.${s.key}`] = s.value || '';
    }
    setFormValues(values);
  }, [socialSettings.length, footerSettings.length, ctaSettings.length]);

  const handleSave = () => {
    const updates = Object.entries(formValues).map(([compoundKey, value]) => {
      const [group, key] = compoundKey.split('.');
      return { group, key, value };
    });
    onSave(updates);
  };

  return (
    <div>
      {/* Social Media */}
      <h2 className="text-lg font-bold text-[#0b1c30] mb-4">Social Media Links</h2>
      <div className="space-y-4 max-w-2xl mb-8">
        {[
          { key: 'facebookUrl', label: 'Facebook URL' },
          { key: 'instagramUrl', label: 'Instagram URL' },
          { key: 'tiktokUrl', label: 'TikTok URL' },
          { key: 'xUrl', label: 'X (Twitter) URL' },
        ].map((field) => (
          <div key={field.key}>
            <label className="block text-sm font-medium text-[#5f5e5e] mb-1">{field.label}</label>
            <Input
              value={formValues[`social.${field.key}`] || ''}
              onChange={(e) => setFormValues({ ...formValues, [`social.${field.key}`]: e.target.value })}
              placeholder="https://..."
            />
          </div>
        ))}
      </div>

      {/* CTA Section */}
      <h2 className="text-lg font-bold text-[#0b1c30] mb-4">Call to Action</h2>
      <div className="space-y-4 max-w-2xl mb-8">
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">CTA Headline</label>
          <Input
            value={formValues['cta.headline'] || ''}
            onChange={(e) => setFormValues({ ...formValues, 'cta.headline': e.target.value })}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">CTA Description</label>
          <Textarea
            value={formValues['cta.description'] || ''}
            onChange={(e) => setFormValues({ ...formValues, 'cta.description': e.target.value })}
            rows={3}
          />
        </div>
      </div>

      {/* Footer */}
      <h2 className="text-lg font-bold text-[#0b1c30] mb-4">Footer</h2>
      <div className="space-y-4 max-w-2xl mb-6">
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">About Text</label>
          <Textarea
            value={formValues['footer.aboutText'] || ''}
            onChange={(e) => setFormValues({ ...formValues, 'footer.aboutText': e.target.value })}
            rows={3}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Copyright Text</label>
          <Input
            value={formValues['footer.copyrightText'] || ''}
            onChange={(e) => setFormValues({ ...formValues, 'footer.copyrightText': e.target.value })}
          />
        </div>
      </div>

      <Button onClick={handleSave} disabled={isSaving}>
        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
        Save Changes
      </Button>
    </div>
  );
}

// ─── Content Items Tab (Features, How It Works, Stats, Showcase, Team) ──
function ContentItemsTab({
  section,
  items,
  onCreate,
  onUpdate,
  onDelete,
  isCreating,
  sectionConfig,
}: {
  section: string;
  items: ContentItemData[];
  onCreate: (data: { order: number; data: Record<string, any>; isActive?: boolean }) => void;
  onUpdate: (id: string, data: any) => void;
  onDelete: (id: string) => void;
  isCreating: boolean;
  sectionConfig: { title: string; fields: { key: string; label: string; type: 'text' | 'textarea' | 'number' | 'image' }[] };
}) {
  const [editingItem, setEditingItem] = useState<ContentItemData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [uploading, setUploading] = useState(false);
  const queryClient = useQueryClient();

  const sortedItems = [...items].sort((a, b) => a.order - b.order);

  const openCreateModal = () => {
    const defaults: Record<string, any> = {};
    for (const f of sectionConfig.fields) {
      defaults[f.key] = f.type === 'number' ? 0 : '';
    }
    setFormData(defaults);
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: ContentItemData) => {
    setFormData({ ...item.data });
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (editingItem) {
      onUpdate(editingItem.id, { data: formData });
    } else {
      onCreate({
        order: sortedItems.length,
        data: formData,
        isActive: true,
      });
    }
    setIsModalOpen(false);
  };

  const handleImageUpload = async (fieldKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('type', section === 'team' ? 'team' : 'content');
      const res = await apiClient.post('/cloudinary/image', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFormData({ ...formData, [fieldKey]: res.data.url });
    } catch (err) {
      console.error('Upload failed:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleToggleActive = (item: ContentItemData) => {
    onUpdate(item.id, { isActive: !item.isActive });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-bold text-[#0b1c30] capitalize">
          {section.replace(/_/g, ' ')}
        </h2>
        <Button onClick={openCreateModal} disabled={isCreating}>
          {isCreating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
          Add {sectionConfig.title}
        </Button>
      </div>

      {sortedItems.length === 0 ? (
        <div className="text-center py-12 text-[#5f5e5e]">
          <p className="text-sm">No items yet. Click "Add {sectionConfig.title}" to create one.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedItems.map((item, idx) => (
            <div
              key={item.id}
              className={`flex items-center gap-4 p-4 rounded-lg border transition-all ${
                item.isActive ? 'border-[#e2dfde] bg-white' : 'border-[#e2dfde] bg-gray-50 opacity-60'
              }`}
            >
              {/* Order number */}
              <div className="w-8 h-8 rounded-full bg-[#B28B53]/10 flex items-center justify-center text-[#B28B53] font-bold text-sm flex-shrink-0">
                {idx + 1}
              </div>

              {/* Content preview */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#0b1c30] truncate">
                  {item.data.title || item.data.name || item.data.value || item.data.label || `Item ${idx + 1}`}
                </p>
                <p className="text-xs text-[#5f5e5e] truncate mt-0.5">
                  {item.data.description || item.data.bio || item.data.role || ''}
                </p>
              </div>

              {/* Active toggle */}
              <button
                onClick={() => handleToggleActive(item)}
                className={`px-2 py-1 rounded text-xs font-semibold ${
                  item.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                }`}
              >
                {item.isActive ? 'Active' : 'Inactive'}
              </button>

              {/* Actions */}
              <button
                onClick={() => openEditModal(item)}
                className="p-2 rounded-lg hover:bg-[#f0ebe4] text-[#5f5e5e] hover:text-[#B28B53] transition-colors"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setDeleteId(item.id)}
                className="p-2 rounded-lg hover:bg-red-50 text-[#5f5e5e] hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? `Edit ${sectionConfig.title}` : `Add ${sectionConfig.title}`}
        size="md"
      >
        <div className="space-y-4">
          {sectionConfig.fields.map((field) => (
            <div key={field.key}>
              <label className="block text-sm font-medium text-[#5f5e5e] mb-1">{field.label}</label>
              {field.type === 'textarea' ? (
                <Textarea
                  value={formData[field.key] || ''}
                  onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                  rows={3}
                />
              ) : field.type === 'number' ? (
                <Input
                  type="number"
                  value={formData[field.key] || 0}
                  onChange={(e) => setFormData({ ...formData, [field.key]: parseInt(e.target.value) || 0 })}
                />
              ) : field.type === 'image' ? (
                <div>
                  {formData[field.key] && (
                    <div className="mb-2 relative inline-block">
                      <img
                        src={formData[field.key]}
                        alt="Preview"
                        className="w-20 h-20 object-cover rounded-lg border"
                      />
                      <button
                        onClick={() => setFormData({ ...formData, [field.key]: '' })}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <label className="flex items-center gap-2 cursor-pointer px-3 py-2 border border-[#e2dfde] rounded-lg hover:bg-[#f8f9ff] transition-colors text-sm text-[#5f5e5e]">
                    <Upload className="w-4 h-4" />
                    {uploading ? 'Uploading...' : 'Choose Image'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(field.key, e)}
                    />
                  </label>
                  <Input
                    value={formData[field.key] || ''}
                    onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                    placeholder="Or paste image URL..."
                    className="mt-2"
                  />
                </div>
              ) : (
                <Input
                  value={formData[field.key] || ''}
                  onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                />
              )}
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="outline" onClick={() => setIsModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            <Save className="w-4 h-4 mr-2" />
            {editingItem ? 'Update' : 'Create'}
          </Button>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDelete(deleteId);
          setDeleteId(null);
        }}
        title="Delete Item"
        message="Are you sure you want to delete this item? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
