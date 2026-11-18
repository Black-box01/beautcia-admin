'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { AlertDialog, ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Save, Plus, Trash2, Edit3, Upload, X,
  Settings, Layout, Star, BarChart3, Image as ImageIcon,
  Users, Share2, CheckCircle, Loader2, Search, FileText
} from 'lucide-react';
import { ICON_OPTIONS, getIconComponent } from './icon-options';

// ─── Tab Definitions (per-site) ────────────────────────────────────
const SITE_TAB_CONFIG: Record<string, { id: string; label: string; icon: any }[]> = {
  main_website: [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'hero', label: 'Hero', icon: Layout },
    { id: 'why_beautcia', label: 'Why Beautcia', icon: Star },
    { id: 'features', label: 'Features', icon: Star },
    { id: 'stats', label: 'Stats', icon: BarChart3 },
    { id: 'showcase', label: 'Showcase', icon: ImageIcon },
    { id: 'about', label: 'About', icon: FileText },
    { id: 'social_footer', label: 'Social & Footer', icon: Share2 },
  ],
  vendor_landing: [
    { id: 'hero', label: 'Hero', icon: Layout },
    { id: 'features', label: 'Features', icon: Star },
    { id: 'how_it_works', label: 'How It Works', icon: FileText },
    { id: 'cta', label: 'Start Getting Paid Today', icon: CheckCircle },
    { id: 'social_footer', label: 'Socials & Footer', icon: Share2 },
  ],
  customer_landing: [
    { id: 'hero', label: 'Hero', icon: Layout },
    { id: 'why_beautcia', label: 'Why Choose Beautcia', icon: Star },
    { id: 'how_it_works', label: 'How It Works', icon: FileText },
    { id: 'cta', label: 'Ready to Look Your Best', icon: CheckCircle },
    { id: 'social_footer', label: 'Social & Footer', icon: Share2 },
  ],
};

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

// ─── Helper ────────────────────────────────────────────────────────
function getSettingValue(settings: Record<string, SiteSettingItem[]>, group: string, key: string): string {
  const groupSettings = settings[group] || [];
  const setting = groupSettings.find((s) => s.key === key);
  return setting?.value || '';
}

// ─── Main Component ────────────────────────────────────────────────
export function SiteContentPage({ siteId, siteName }: { siteId: string; siteName: string }) {
  const tabs = SITE_TAB_CONFIG[siteId] || SITE_TAB_CONFIG.main_website;
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const [seedSuccess, setSeedSuccess] = useState(false);
  const queryClient = useQueryClient();

  const { data: contentData, isLoading } = useQuery({
    queryKey: ['site-content', siteId],
    staleTime: 60_000,
    queryFn: async () => {
      const res = await apiClient.get('/site-content', { params: { siteId } });
      return res.data.data as {
        settings: Record<string, SiteSettingItem[]>;
        contentItems: Record<string, ContentItemData[]>;
      };
    },
  });

  const settings = contentData?.settings || {};
  const items = contentData?.contentItems || {};

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: { settings: { group: string; key: string; value: string }[] }) => {
      const res = await apiClient.put(`/site-content/settings?siteId=${siteId}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-content', siteId] });
    },
    onError: (error: any) => {
      console.error('Update settings error:', error);
      setErrorAlert(`Failed to save settings: ${error.response?.data?.message || error.message || 'Unknown error'}`);
    },
  });

  const createItemMutation = useMutation({
    mutationFn: async (data: { section: string; order: number; data: Record<string, any>; isActive?: boolean }) => {
      const res = await apiClient.post(`/site-content/items?siteId=${siteId}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-content', siteId] });
    },
    onError: (error: any) => {
      console.error('Create item error:', error);
      setErrorAlert(`Failed to create item: ${error.response?.data?.message || error.message || 'Unknown error'}`);
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiClient.put(`/site-content/items/${id}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-content', siteId] });
    },
    onError: (error: any) => {
      console.error('Update item error:', error);
      setErrorAlert(`Failed to update item: ${error.response?.data?.message || error.message || 'Unknown error'}`);
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/site-content/items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-content', siteId] });
    },
    onError: (error: any) => {
      console.error('Delete item error:', error);
      setErrorAlert(`Failed to delete item: ${error.response?.data?.message || error.message || 'Unknown error'}`);
    },
  });

  const seedMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post(`/site-content/seed?siteId=${siteId}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-content', siteId] });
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
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c30]" style={{ fontFamily: "'Hanken Grotesk', sans-serif" }}>
            Content — {siteName}
          </h1>
          <p className="text-sm text-[#5f5e5e] mt-1">
            Manage all content displayed on the {siteName}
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

      <div className="flex gap-1 mb-6 overflow-x-auto pb-2 border-b border-[#e2dfde]">
        {tabs.map((tab) => {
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

      <div className="bg-white rounded-xl border border-[#e2dfde] p-6 shadow-sm">
        {activeTab === 'general' && (
          <SettingsTab
            settings={settings}
            activeTab={activeTab}
            onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
            isSaving={updateSettingsMutation.isPending}
            siteId={siteId}
          />
        )}
        {activeTab === 'hero' && (
          <div className="space-y-8">
            <SettingsTab
              settings={settings}
              activeTab={activeTab}
              onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
              isSaving={updateSettingsMutation.isPending}
              siteId={siteId}
            />
            <div className="border-t border-[#e2dfde] pt-6">
              <ContentItemsTab
                section="hero_features"
                items={items['hero_features'] || []}
                onCreate={(data) => createItemMutation.mutate({ section: 'hero_features', ...data })}
                onUpdate={(id, data) => updateItemMutation.mutate({ id, data })}
                onDelete={(id) => deleteItemMutation.mutate(id)}
                isCreating={createItemMutation.isPending}
                sectionConfig={getSectionConfig('hero_features')}
              />
            </div>
          </div>
        )}
        {activeTab === 'why_beautcia' && (
          <div className="space-y-8">
            <SettingsTab
              settings={settings}
              activeTab={activeTab}
              onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
              isSaving={updateSettingsMutation.isPending}
              siteId={siteId}
            />
            <div className="border-t border-[#e2dfde] pt-6">
              <ContentItemsTab
                section="features"
                items={items['features'] || []}
                onCreate={(data) => createItemMutation.mutate({ section: 'features', ...data })}
                onUpdate={(id, data) => updateItemMutation.mutate({ id, data })}
                onDelete={(id) => deleteItemMutation.mutate(id)}
                isCreating={createItemMutation.isPending}
                sectionConfig={getSectionConfig('features')}
              />
            </div>
            {/* Only show why_images for vendor_landing */}
            {siteId === 'vendor_landing' && (
              <div className="border-t border-[#e2dfde] pt-6">
                <ContentItemsTab
                  section="why_images"
                  items={items['why_images'] || []}
                  onCreate={(data) => createItemMutation.mutate({ section: 'why_images', ...data })}
                  onUpdate={(id, data) => updateItemMutation.mutate({ id, data })}
                  onDelete={(id) => deleteItemMutation.mutate(id)}
                  isCreating={createItemMutation.isPending}
                  sectionConfig={getSectionConfig('why_images')}
                />
              </div>
            )}
          </div>
        )}
        {activeTab === 'social_footer' && (
          <SocialFooterTab
            settings={settings}
            siteId={siteId}
            onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
            isSaving={updateSettingsMutation.isPending}
          />
        )}
        {activeTab === 'features' && (
          <div className="space-y-8">
            <SettingsTab
              settings={settings}
              activeTab={activeTab}
              onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
              isSaving={updateSettingsMutation.isPending}
              siteId={siteId}
            />
            <div className="border-t border-[#e2dfde] pt-6">
              <ContentItemsTab
                section="features"
                items={items['features'] || []}
                onCreate={(data) => createItemMutation.mutate({ section: 'features', ...data })}
                onUpdate={(id, data) => updateItemMutation.mutate({ id, data })}
                onDelete={(id) => deleteItemMutation.mutate(id)}
                isCreating={createItemMutation.isPending}
                sectionConfig={getSectionConfig('features')}
              />
            </div>
          </div>
        )}
        {activeTab === 'showcase' && (
          <div className="space-y-8">
            <SettingsTab
              settings={settings}
              activeTab={activeTab}
              onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
              isSaving={updateSettingsMutation.isPending}
              siteId={siteId}
            />
            <div className="border-t border-[#e2dfde] pt-6">
              <ContentItemsTab
                section="showcase"
                items={items['showcase'] || []}
                onCreate={(data) => createItemMutation.mutate({ section: 'showcase', ...data })}
                onUpdate={(id, data) => updateItemMutation.mutate({ id, data })}
                onDelete={(id) => deleteItemMutation.mutate(id)}
                isCreating={createItemMutation.isPending}
                sectionConfig={getSectionConfig('showcase')}
              />
            </div>
          </div>
        )}
        {activeTab === 'about' && (
          <div className="space-y-8">
            <SettingsTab
              settings={settings}
              activeTab={activeTab}
              onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
              isSaving={updateSettingsMutation.isPending}
              siteId={siteId}
            />
            <div className="border-t border-[#e2dfde] pt-6">
              <ContentItemsTab
                section="about_images"
                items={items['about_images'] || []}
                onCreate={(data) => createItemMutation.mutate({ section: 'about_images', ...data })}
                onUpdate={(id, data) => updateItemMutation.mutate({ id, data })}
                onDelete={(id) => deleteItemMutation.mutate(id)}
                isCreating={createItemMutation.isPending}
                sectionConfig={getSectionConfig('about_images')}
              />
            </div>
          </div>
        )}
        {activeTab === 'stats' && (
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
        {activeTab === 'how_it_works' && (
          <div className="space-y-8">
            <SettingsTab
              settings={settings}
              activeTab={activeTab}
              onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
              isSaving={updateSettingsMutation.isPending}
              siteId={siteId}
            />
            <div className="border-t border-[#e2dfde] pt-6">
              <ContentItemsTab
                section="how_it_works"
                items={items['how_it_works'] || []}
                onCreate={(data) => createItemMutation.mutate({ section: 'how_it_works', ...data })}
                onUpdate={(id, data) => updateItemMutation.mutate({ id, data })}
                onDelete={(id) => deleteItemMutation.mutate(id)}
                isCreating={createItemMutation.isPending}
                sectionConfig={getSectionConfig('how_it_works')}
              />
            </div>
          </div>
        )}
        {activeTab === 'cta' && (
          <SettingsTab
            settings={settings}
            activeTab={activeTab}
            onSave={(updates) => updateSettingsMutation.mutate({ settings: updates })}
            isSaving={updateSettingsMutation.isPending}
            siteId={siteId}
          />
        )}
      </div>

      {/* Success Alert */}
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

      {/* Seed Success Alert */}
      <AlertDialog
        isOpen={seedSuccess}
        onClose={() => setSeedSuccess(false)}
        title="Success"
        message="Default content loaded successfully"
        variant="success"
      />

      {/* Error Alert */}
      <AlertDialog
        isOpen={!!errorAlert}
        onClose={() => setErrorAlert(null)}
        title="Error"
        message={errorAlert || ''}
        variant="error"
      />
    </div>
  );
}

// ─── Section Config ────────────────────────────────────────────────
type FieldType = 'text' | 'textarea' | 'number' | 'image' | 'icon';

function getSectionConfig(section: string) {
  const configs: Record<string, { title: string; fields: { key: string; label: string; type: FieldType }[] }> = {
    hero_features: {
      title: 'Hero Feature',
      fields: [
        { key: 'title', label: 'Title', type: 'text' },
        { key: 'icon', label: 'Icon', type: 'icon' },
      ],
    },
    features: {
      title: 'Feature',
      fields: [
        { key: 'title', label: 'Title', type: 'text' },
        { key: 'description', label: 'Description', type: 'textarea' },
        { key: 'icon', label: 'Icon', type: 'icon' },
      ],
    },
    how_it_works: {
      title: 'Step',
      fields: [
        { key: 'title', label: 'Title', type: 'text' },
        { key: 'description', label: 'Description', type: 'textarea' },
        { key: 'step', label: 'Step Number', type: 'number' },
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
        { key: 'imageUrl', label: 'Image', type: 'image' },
        { key: 'label', label: 'Label', type: 'text' },
      ],
    },
    features_banner: {
      title: 'Banner Image',
      fields: [
        { key: 'imageUrl', label: 'Image', type: 'image' },
        { key: 'alt', label: 'Alt Text', type: 'text' },
      ],
    },
    why_images: {
      title: 'Image',
      fields: [
        { key: 'imageUrl', label: 'Image', type: 'image' },
        { key: 'alt', label: 'Alt Text', type: 'text' },
        { key: 'tag', label: 'Overlay Tag (optional)', type: 'text' },
      ],
    },
    about_images: {
      title: 'About Image',
      fields: [
        { key: 'imageUrl', label: 'Image', type: 'image' },
        { key: 'alt', label: 'Alt Text', type: 'text' },
      ],
    },
  };
  return configs[section] || { title: 'Item', fields: [] };
}

// ─── Settings Tab ──────────────────────────────────────────────────
function SettingsTab({ settings, activeTab, onSave, isSaving, siteId }: {
  settings: Record<string, SiteSettingItem[]>;
  activeTab: string;
  onSave: (updates: { group: string; key: string; value: string }[]) => void;
  isSaving: boolean;
  siteId?: string;
}) {
  const groupSettings = settings[activeTab] || [];
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  // Create a stable key from the actual setting values to trigger re-sync after save
  // Memoize to prevent unnecessary recomputation
  const settingsKey = useMemo(
    () => groupSettings.map(s => `${s.key}:${s.value}`).join('|'),
    [groupSettings]
  );

  useEffect(() => {
    const values: Record<string, string> = {};
    for (const s of groupSettings) {
      values[s.key] = s.value || '';
    }
    setFormValues(values);
  }, [activeTab, settingsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = () => {
    const updates = Object.entries(formValues).map(([key, value]) => ({
      group: activeTab, key, value,
    }));
    onSave(updates);
  };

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
      { key: 'eyebrow', label: 'Eyebrow Text', type: 'text' },
      { key: 'headline', label: 'Headline', type: 'text' },
      { key: 'lead', label: 'Lead Paragraph', type: 'textarea' },
      { key: 'trust_text', label: 'Trust Badge Text', type: 'textarea' },
      // Only show trust badge details for vendor_landing
      ...(siteId === 'vendor_landing' ? [
        { key: 'trust_stars', label: 'Trust Badge Star Rating (1-5)', type: 'text' as const },
        { key: 'trust_name', label: 'Trust Badge Writer Name', type: 'text' as const },
        { key: 'trust_image', label: 'Trust Badge Profile Image URL (optional)', type: 'text' as const },
      ] : []),
    ],
    features: [
      { key: 'title', label: 'Section Title', type: 'text' },
      { key: 'description', label: 'Section Description', type: 'textarea' },
    ],
    why_beautcia: [
      { key: 'title', label: 'Section Title', type: 'text' },
      { key: 'description', label: 'Section Description', type: 'textarea' },
    ],
    showcase: [
      { key: 'title', label: 'Section Title', type: 'text' },
      { key: 'description', label: 'Section Description', type: 'textarea' },
    ],
    about: [
      { key: 'eyebrow', label: 'Eyebrow Text', type: 'text' },
      { key: 'title', label: 'Section Title', type: 'text' },
      { key: 'description', label: 'Section Description', type: 'textarea' },
      { key: 'intro_paragraph', label: 'Introduction Paragraph', type: 'textarea' },
      { key: 'story_title', label: 'Story Section Title', type: 'text' },
      { key: 'story_intro', label: 'Story Intro', type: 'textarea' },
      { key: 'story_paragraph1', label: 'Story Paragraph 1', type: 'textarea' },
      { key: 'story_paragraph2', label: 'Story Paragraph 2', type: 'textarea' },
      { key: 'story_paragraph3', label: 'Story Paragraph 3', type: 'textarea' },
      { key: 'story_paragraph4', label: 'Story Paragraph 4', type: 'textarea' },
      { key: 'story_highlight', label: 'Story Highlight Text', type: 'textarea' },
      { key: 'who_title', label: 'Who Section Title', type: 'text' },
      { key: 'who_description', label: 'Who Section Description', type: 'textarea' },
      { key: 'for_pro_title', label: 'For Professionals Title', type: 'text' },
      { key: 'for_pro_description', label: 'For Professionals Description', type: 'textarea' },
      { key: 'for_clients_title', label: 'For Clients Title', type: 'text' },
      { key: 'for_clients_description', label: 'For Clients Description', type: 'textarea' },
      { key: 'different_title', label: 'Different Section Title', type: 'text' },
      { key: 'different_paragraph1', label: 'Different Paragraph 1', type: 'textarea' },
      { key: 'different_paragraph2', label: 'Different Paragraph 2', type: 'textarea' },
      { key: 'different_paragraph3', label: 'Different Paragraph 3', type: 'textarea' },
      { key: 'based_title', label: 'Based Section Title', type: 'text' },
      { key: 'based_description', label: 'Based Section Description', type: 'textarea' },
      { key: 'mission_title', label: 'Mission Title', type: 'text' },
      { key: 'mission_description', label: 'Mission Description', type: 'textarea' },
      { key: 'vision_title', label: 'Vision Title', type: 'text' },
      { key: 'vision_description', label: 'Vision Description', type: 'textarea' },
      { key: 'closing_text', label: 'Closing Text', type: 'textarea' },
    ],
    how_it_works: [
      { key: 'kicker', label: 'Kicker Text', type: 'text' },
      { key: 'title', label: 'Section Title', type: 'text' },
      { key: 'subtitle', label: 'Section Subtitle', type: 'textarea' },
    ],
    cta: [
      { key: 'kicker', label: 'CTA Kicker', type: 'text' },
      { key: 'title', label: 'CTA Title', type: 'textarea' },
      { key: 'subtitle', label: 'CTA Subtitle', type: 'textarea' },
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
              <Textarea value={formValues[field.key] || ''} onChange={(e) => setFormValues({ ...formValues, [field.key]: e.target.value })} rows={3} />
            ) : (
              <Input value={formValues[field.key] || ''} onChange={(e) => setFormValues({ ...formValues, [field.key]: e.target.value })} />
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
function SocialFooterTab({ settings, siteId, onSave, isSaving }: {
  settings: Record<string, SiteSettingItem[]>;
  siteId: string;
  onSave: (updates: { group: string; key: string; value: string }[]) => void;
  isSaving: boolean;
}) {
  const socialSettings = settings['social'] || [];
  const footerSettings = settings['footer'] || [];
  const ctaSettings = settings['cta'] || [];
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  // Create a stable key from the actual setting values to trigger re-sync after save
  // Memoize to prevent unnecessary recomputation
  const settingsKey = useMemo(
    () => [...socialSettings, ...footerSettings, ...ctaSettings]
      .map(s => `${s.group}.${s.key}:${s.value}`).join('|'),
    [socialSettings, footerSettings, ctaSettings]
  );

  useEffect(() => {
    const values: Record<string, string> = {};
    for (const s of [...socialSettings, ...footerSettings, ...ctaSettings]) {
      values[`${s.group}.${s.key}`] = s.value || '';
    }
    setFormValues(values);
  }, [settingsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = () => {
    const updates = Object.entries(formValues).map(([compoundKey, value]) => {
      const [group, key] = compoundKey.split('.');
      return { group, key, value };
    });
    onSave(updates);
  };

  return (
    <div>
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

      {/* CTA section only shown for main_website; vendor/customer have dedicated CTA tab */}
      {siteId === 'main_website' && (
        <>
          <h2 className="text-lg font-bold text-[#0b1c30] mb-4">Call to Action</h2>
          <div className="space-y-4 max-w-2xl mb-8">
            <div>
              <label className="block text-sm font-medium text-[#5f5e5e] mb-1">CTA Kicker</label>
              <Input value={formValues['cta.kicker'] || ''} onChange={(e) => setFormValues({ ...formValues, 'cta.kicker': e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#5f5e5e] mb-1">CTA Title</label>
              <Textarea value={formValues['cta.title'] || ''} onChange={(e) => setFormValues({ ...formValues, 'cta.title': e.target.value })} rows={2} />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#5f5e5e] mb-1">CTA Subtitle</label>
              <Textarea value={formValues['cta.subtitle'] || ''} onChange={(e) => setFormValues({ ...formValues, 'cta.subtitle': e.target.value })} rows={3} />
            </div>
          </div>
        </>
      )}

      <h2 className="text-lg font-bold text-[#0b1c30] mb-4">Footer</h2>
      <div className="space-y-4 max-w-2xl mb-6">
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">About Text</label>
          <Textarea value={formValues['footer.aboutText'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.aboutText': e.target.value })} rows={3} />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Copyright Text</label>
          <Input value={formValues['footer.copyrightText'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.copyrightText': e.target.value })} />
        </div>
      </div>

      <h2 className="text-lg font-bold text-[#0b1c30] mb-4">Contact</h2>
      <div className="space-y-4 max-w-2xl mb-8">
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Contact Phone</label>
          <Input value={formValues['footer.contactPhone'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.contactPhone': e.target.value })} placeholder="+2348..." />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Contact Email</label>
          <Input value={formValues['footer.contactEmail'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.contactEmail': e.target.value })} placeholder="hello@beautcia.com" />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Contact WhatsApp</label>
          <Input value={formValues['footer.contactWhatsApp'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.contactWhatsApp': e.target.value })} placeholder="+2348..." />
        </div>
      </div>

      <h2 className="text-lg font-bold text-[#0b1c30] mb-4">App Download Links</h2>
      <div className="space-y-4 max-w-2xl mb-8">
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Google Play URL</label>
          <Input value={formValues['footer.playStoreUrl'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.playStoreUrl': e.target.value })} placeholder="https://play.google.com/..." />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">App Store URL</label>
          <Input value={formValues['footer.appStoreUrl'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.appStoreUrl': e.target.value })} placeholder="https://apps.apple.com/..." />
        </div>
      </div>

      <h2 className="text-lg font-bold text-[#0b1c30] mb-4">Developer Credit</h2>
      <div className="space-y-4 max-w-2xl mb-6">
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Developer Name</label>
          <Input value={formValues['footer.devCreditName'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.devCreditName': e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Developer Website</label>
          <Input value={formValues['footer.devCreditUrl'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.devCreditUrl': e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Developer Email</label>
          <Input value={formValues['footer.devCreditEmail'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.devCreditEmail': e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Developer Phone 1</label>
          <Input value={formValues['footer.devCreditPhone1'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.devCreditPhone1': e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#5f5e5e] mb-1">Developer Phone 2</label>
          <Input value={formValues['footer.devCreditPhone2'] || ''} onChange={(e) => setFormValues({ ...formValues, 'footer.devCreditPhone2': e.target.value })} />
        </div>
      </div>

      <Button onClick={handleSave} disabled={isSaving}>
        {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
        Save Changes
      </Button>
    </div>
  );
}

// ─── Content Items Tab ─────────────────────────────────────────────
function ContentItemsTab({ section, items, onCreate, onUpdate, onDelete, isCreating, sectionConfig }: {
  section: string;
  items: ContentItemData[];
  onCreate: (data: { order: number; data: Record<string, any>; isActive?: boolean }) => void;
  onUpdate: (id: string, data: any) => void;
  onDelete: (id: string) => void;
  isCreating: boolean;
  sectionConfig: { title: string; fields: { key: string; label: string; type: FieldType }[] };
}) {
  const [editingItem, setEditingItem] = useState<ContentItemData | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [uploading, setUploading] = useState(false);
  const [iconSearch, setIconSearch] = useState('');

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
      onCreate({ order: sortedItems.length, data: formData, isActive: true });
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
        <h2 className="text-lg font-bold text-[#0b1c30] capitalize">{section.replace(/_/g, ' ')}</h2>
        <Button onClick={openCreateModal} disabled={isCreating}>
          {isCreating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
          Add {sectionConfig.title}
        </Button>
      </div>

      {sortedItems.length === 0 ? (
        <div className="text-center py-12 text-[#5f5e5e]">
          <p className="text-sm">No items yet. Click &quot;Add {sectionConfig.title}&quot; to create one.</p>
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
              <div className="w-8 h-8 rounded-full bg-[#B28B53]/10 flex items-center justify-center text-[#B28B53] font-bold text-sm flex-shrink-0">
                {idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#0b1c30] truncate">
                  {item.data.title || item.data.name || item.data.value || item.data.label || `Item ${idx + 1}`}
                </p>
                <p className="text-xs text-[#5f5e5e] truncate mt-0.5">
                  {item.data.description || item.data.bio || item.data.role || ''}
                </p>
              </div>
              <button
                onClick={() => handleToggleActive(item)}
                className={`px-2 py-1 rounded text-xs font-semibold ${
                  item.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                }`}
              >
                {item.isActive ? 'Active' : 'Inactive'}
              </button>
              <button onClick={() => openEditModal(item)} className="p-2 rounded-lg hover:bg-[#f0ebe4] text-[#5f5e5e] hover:text-[#B28B53] transition-colors">
                <Edit3 className="w-4 h-4" />
              </button>
              <button onClick={() => setDeleteId(item.id)} className="p-2 rounded-lg hover:bg-red-50 text-[#5f5e5e] hover:text-red-500 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => { setIsModalOpen(false); setIconSearch(''); }} title={editingItem ? `Edit ${sectionConfig.title}` : `Add ${sectionConfig.title}`} size="lg">
        <div className="space-y-4">
          {sectionConfig.fields.map((field) => (
            <div key={field.key}>
              <label className="block text-sm font-medium text-[#5f5e5e] mb-1">{field.label}</label>
              {field.type === 'textarea' ? (
                <Textarea value={formData[field.key] || ''} onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })} rows={3} />
              ) : field.type === 'number' ? (
                <Input type="number" value={formData[field.key] || 0} onChange={(e) => setFormData({ ...formData, [field.key]: parseInt(e.target.value) || 0 })} />
              ) : field.type === 'image' ? (
                <div>
                  {formData[field.key] && (
                    <div className="mb-2 relative inline-block">
                      <img src={formData[field.key]} alt="Preview" className="w-20 h-20 object-cover rounded-lg border" />
                      <button onClick={() => setFormData({ ...formData, [field.key]: '' })} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <label className="flex items-center gap-2 cursor-pointer px-3 py-2 border border-[#e2dfde] rounded-lg hover:bg-[#f8f9ff] transition-colors text-sm text-[#5f5e5e]">
                    <Upload className="w-4 h-4" />
                    {uploading ? 'Uploading...' : 'Choose Image'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(field.key, e)} />
                  </label>
                  <Input value={formData[field.key] || ''} onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })} placeholder="Or paste image URL..." className="mt-2" />
                </div>
              ) : field.type === 'icon' ? (
                <div>
                  {/* Selected icon preview */}
                  {formData[field.key] && (() => {
                    const SelIcon = getIconComponent(formData[field.key]);
                    return (
                      <div className="flex items-center gap-2 mb-2 px-3 py-2 bg-[#f8f9ff] border border-[#e2dfde] rounded-lg">
                        {SelIcon && <SelIcon className="w-5 h-5 text-[#B28B53]" />}
                        <span className="text-sm font-medium text-[#0b1c30]">{formData[field.key]}</span>
                        <button onClick={() => setFormData({ ...formData, [field.key]: '' })} className="ml-auto p-1 rounded hover:bg-red-50 text-[#5f5e5e] hover:text-red-500">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })()}
                  {/* Search */}
                  <div className="relative mb-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5f5e5e]" />
                    <Input
                      value={iconSearch}
                      onChange={(e) => setIconSearch(e.target.value)}
                      placeholder="Search icons..."
                      className="pl-9"
                    />
                  </div>
                  {/* Icon grid */}
                  <div className="grid grid-cols-8 gap-1.5 max-h-48 overflow-y-auto p-1 border border-[#e2dfde] rounded-lg">
                    {ICON_OPTIONS
                      .filter((i) => i.name.includes(iconSearch.toLowerCase()))
                      .map((icon) => {
                        const Icon = icon.component;
                        const isSelected = formData[field.key] === icon.name;
                        return (
                          <button
                            key={icon.name}
                            type="button"
                            onClick={() => { setFormData({ ...formData, [field.key]: icon.name }); setIconSearch(''); }}
                            title={icon.name}
                            className={`flex flex-col items-center justify-center p-1.5 rounded-lg transition-all ${
                              isSelected
                                ? 'bg-[#B28B53] text-white ring-2 ring-[#B28B53] ring-offset-1'
                                : 'hover:bg-[#f0ebe4] text-[#5f5e5e] hover:text-[#B28B53]'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            <span className="text-[8px] mt-0.5 truncate w-full text-center leading-tight">{icon.name}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              ) : (
                <Input value={formData[field.key] || ''} onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })} />
              )}
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
          <Button onClick={handleSave}>
            <Save className="w-4 h-4 mr-2" />
            {editingItem ? 'Update' : 'Create'}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => { if (deleteId) onDelete(deleteId); setDeleteId(null); }}
        title="Delete Item"
        message="Are you sure you want to delete this item? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
