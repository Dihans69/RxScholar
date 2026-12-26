import React, { useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Save,
  Copy,
  FileText,
  Navigation,
  LayoutTemplate,
} from 'lucide-react';
import type {
  ContentBlockEntry,
  CustomPageConfig,
  NavigationItemConfig,
  PageSectionConfig,
  PageSectionType,
} from '../../../types/masterAdmin';

interface MasterPageAndNavBuilderViewProps {
  mode: 'navigation' | 'pages';
  navigation: NavigationItemConfig[];
  pages: CustomPageConfig[];
  contentBlocks: ContentBlockEntry[];
  busy: boolean;
  onSaveNavigation: (next: NavigationItemConfig[]) => Promise<void>;
  onSavePages: (next: CustomPageConfig[]) => Promise<void>;
  onSaveContentBlocks: (next: ContentBlockEntry[]) => Promise<void>;
}

const SECTION_TYPES: PageSectionType[] = [
  'heading',
  'text',
  'banner',
  'card_grid',
  'announcement',
  'button_cta',
  'accordion',
  'stats',
  'divider',
];

export const MasterPageAndNavBuilderView: React.FC<MasterPageAndNavBuilderViewProps> = ({
  mode,
  navigation,
  pages,
  contentBlocks,
  busy,
  onSaveNavigation,
  onSavePages,
  onSaveContentBlocks,
}) => {
  const [navItems, setNavItems] = useState<NavigationItemConfig[]>(
    [...navigation].sort((a, b) => a.order - b.order)
  );
  const [pageList, setPageList] = useState<CustomPageConfig[]>(pages);
  const [selectedPageId, setSelectedPageId] = useState<string>(pages[0]?.id || '');
  const [blocks, setBlocks] = useState<ContentBlockEntry[]>(contentBlocks);
  const [pageSubTab, setPageSubTab] = useState<'pages' | 'content'>('pages');

  const moveNav = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= navItems.length) return;
    const copy = [...navItems];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setNavItems(copy.map((item, i) => ({ ...item, order: i + 1 })));
  };

  const addCustomNav = () => {
    const id = `nav-custom-${Date.now()}`;
    setNavItems((prev) => [
      ...prev,
      {
        id,
        location: 'sidebar',
        groupTitle: 'Resources',
        label: 'Safety Centre',
        destinationTab: 'custom-page:safety-centre',
        icon: '🛡️',
        badge: 'New',
        enabled: true,
        visible: true,
        order: prev.length + 1,
        accessTier: 'free',
        allowedRoles: ['student', 'pharmacist', 'faculty'],
      },
    ]);
  };

  const activePage = pageList.find((p) => p.id === selectedPageId);

  const createPage = () => {
    const slug = `page-${Date.now().toString().slice(-5)}`;
    const page: CustomPageConfig = {
      id: `pg-${Date.now()}`,
      slug,
      title: 'New Custom Page',
      description: 'Describe this page for your users.',
      status: 'draft',
      showInFooter: true,
      updatedAt: new Date().toISOString(),
      sections: [
        {
          id: `sec-${Date.now()}`,
          type: 'banner',
          title: 'Welcome Heading',
          body: 'Edit this safe structured content block with no raw HTML required.',
          tone: 'emerald',
          visible: true,
          order: 1,
        },
      ],
    };
    setPageList((prev) => [...prev, page]);
    setSelectedPageId(page.id);
  };

  const duplicatePage = (p: CustomPageConfig) => {
    const copy: CustomPageConfig = {
      ...p,
      id: `pg-${Date.now()}`,
      slug: `${p.slug}-copy`,
      title: `${p.title} (Copy)`,
      status: 'draft',
      updatedAt: new Date().toISOString(),
    };
    setPageList((prev) => [...prev, copy]);
    setSelectedPageId(copy.id);
  };

  const updateActivePage = (patch: Partial<CustomPageConfig>) => {
    if (!activePage) return;
    setPageList((prev) =>
      prev.map((p) =>
        p.id === activePage.id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      )
    );
  };

  const addSection = (type: PageSectionType) => {
    if (!activePage) return;
    const sec: PageSectionConfig = {
      id: `sec-${Date.now()}`,
      type,
      title: type === 'divider' ? 'Divider' : `New ${type.replace('_', ' ')}`,
      body: type === 'text' || type === 'banner' || type === 'announcement' ? 'Section body text...' : '',
      tone: 'slate',
      items:
        type === 'card_grid' || type === 'accordion' || type === 'stats'
          ? [{ title: 'Item 1', description: 'Description here', value: type === 'stats' ? '100%' : undefined }]
          : undefined,
      visible: true,
      order: activePage.sections.length + 1,
    };
    updateActivePage({ sections: [...activePage.sections, sec] });
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    if (!activePage) return;
    const target = index + delta;
    if (target < 0 || target >= activePage.sections.length) return;
    const copy = [...activePage.sections];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    updateActivePage({ sections: copy.map((s, i) => ({ ...s, order: i + 1 })) });
  };

  if (mode === 'navigation') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <Navigation className="w-4 h-4 text-emerald-400" />
            Reorder, rename, badge, or hide sidebar items and link custom pages.
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={addCustomNav}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Custom Link
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveNavigation(navItems)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Navigation
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {navItems.map((item, idx) => (
            <div
              key={item.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-3 grid grid-cols-1 lg:grid-cols-12 gap-2 items-center text-xs"
            >
              <div className="lg:col-span-1 flex items-center gap-1">
                <button type="button" onClick={() => moveNav(idx, -1)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                <button type="button" onClick={() => moveNav(idx, 1)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
              </div>
              <input
                className="lg:col-span-1 px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-center"
                value={item.icon}
                onChange={(e) =>
                  setNavItems((p) => p.map((n) => (n.id === item.id ? { ...n, icon: e.target.value } : n)))
                }
              />
              <input
                className="lg:col-span-3 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                value={item.label}
                onChange={(e) =>
                  setNavItems((p) => p.map((n) => (n.id === item.id ? { ...n, label: e.target.value } : n)))
                }
              />
              <input
                className="lg:col-span-3 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-[11px] text-slate-300"
                value={item.destinationTab}
                onChange={(e) =>
                  setNavItems((p) =>
                    p.map((n) => (n.id === item.id ? { ...n, destinationTab: e.target.value } : n))
                  )
                }
              />
              <input
                className="lg:col-span-1 px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-200"
                placeholder="Badge"
                value={item.badge || ''}
                onChange={(e) =>
                  setNavItems((p) => p.map((n) => (n.id === item.id ? { ...n, badge: e.target.value } : n)))
                }
              />
              <div className="lg:col-span-3 flex items-center justify-end gap-2">
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) =>
                      setNavItems((p) => p.map((n) => (n.id === item.id ? { ...n, enabled: e.target.checked } : n)))
                    }
                  />
                  On
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.visible}
                    onChange={(e) =>
                      setNavItems((p) => p.map((n) => (n.id === item.id ? { ...n, visible: e.target.checked } : n)))
                    }
                  />
                  Show
                </label>
                {!item.isCoreProtected && (
                  <button
                    type="button"
                    onClick={() => setNavItems((p) => p.filter((n) => n.id !== item.id))}
                    className="p-1.5 rounded bg-rose-950/50 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setPageSubTab('pages')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            pageSubTab === 'pages' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-800'
          }`}
        >
          <LayoutTemplate className="w-3.5 h-3.5" /> Safe Visual Page Builder
        </button>
        <button
          type="button"
          onClick={() => setPageSubTab('content')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            pageSubTab === 'content' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" /> Legal & Content Blocks CMS
        </button>
      </div>

      {pageSubTab === 'pages' ? (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200">Custom Pages</span>
              <button
                type="button"
                onClick={createPage}
                className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
              >
                + New
              </button>
            </div>
            {pageList.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPageId(p.id)}
                className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${
                  selectedPageId === p.id
                    ? 'bg-rose-600/20 border-rose-500/50 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="font-bold truncate">{p.title}</div>
                <div className="text-[10px] text-slate-400 font-mono flex justify-between">
                  <span>/{p.slug}</span>
                  <span className={p.status === 'published' ? 'text-emerald-400' : 'text-amber-400'}>
                    {p.status}
                  </span>
                </div>
              </button>
            ))}
            <button
              type="button"
              disabled={busy}
              onClick={() => onSavePages(pageList)}
              className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save All Pages
            </button>
          </div>

          <div className="lg:col-span-3 space-y-3">
            {activePage ? (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-sm text-white">Editing: {activePage.title}</div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => duplicatePage(activePage)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 text-slate-200 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const remaining = pageList.filter((p) => p.id !== activePage.id);
                        setPageList(remaining);
                        setSelectedPageId(remaining[0]?.id || '');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-rose-950/60 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-slate-400 font-semibold">Page Title</span>
                    <input
                      value={activePage.title}
                      onChange={(e) => updateActivePage({ title: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 font-semibold">URL Slug</span>
                    <input
                      value={activePage.slug}
                      onChange={(e) =>
                        updateActivePage({
                          slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 font-semibold">Status</span>
                    <select
                      value={activePage.status}
                      onChange={(e) =>
                        updateActivePage({ status: e.target.value as 'draft' | 'published' })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                    </select>
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activePage.showInFooter}
                    onChange={(e) => updateActivePage({ showInFooter: e.target.checked })}
                  />
                  Show link in Footer
                </label>

                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-200">Structured Blocks (no raw HTML/JS)</span>
                    <div className="flex flex-wrap gap-1">
                      {SECTION_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => addSection(t)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200 cursor-pointer"
                        >
                          + {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {activePage.sections.map((sec, idx) => (
                    <div
                      key={sec.id}
                      className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-emerald-300">
                          {sec.type}
                        </span>
                        <div className="flex items-center gap-1">
                          <label className="inline-flex items-center gap-1 text-[10px] mr-2">
                            <input
                              type="checkbox"
                              checked={sec.visible}
                              onChange={(e) =>
                                updateActivePage({
                                  sections: activePage.sections.map((s) =>
                                    s.id === sec.id ? { ...s, visible: e.target.checked } : s
                                  ),
                                })
                              }
                            />
                            Visible
                          </label>
                          <button type="button" onClick={() => moveSection(idx, -1)} className="p-1 rounded bg-slate-800 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                          <button type="button" onClick={() => moveSection(idx, 1)} className="p-1 rounded bg-slate-800 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActivePage({
                                sections: activePage.sections.filter((s) => s.id !== sec.id),
                              })
                            }
                            className="p-1 rounded bg-rose-950/60 text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      {sec.type !== 'divider' && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <input
                            placeholder="Title"
                            value={sec.title}
                            onChange={(e) =>
                              updateActivePage({
                                sections: activePage.sections.map((s) =>
                                  s.id === sec.id ? { ...s, title: e.target.value } : s
                                ),
                              })
                            }
                            className="md:col-span-2 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                          />
                          <select
                            value={sec.tone || 'slate'}
                            onChange={(e) =>
                              updateActivePage({
                                sections: activePage.sections.map((s) =>
                                  s.id === sec.id
                                    ? { ...s, tone: e.target.value as PageSectionConfig['tone'] }
                                    : s
                                ),
                              })
                            }
                            className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                          >
                            <option value="slate">Slate</option>
                            <option value="emerald">Emerald</option>
                            <option value="blue">Blue</option>
                            <option value="amber">Amber</option>
                            <option value="rose">Rose</option>
                          </select>
                        </div>
                      )}
                      {['text', 'banner', 'announcement', 'button_cta'].includes(sec.type) && (
                        <textarea
                          rows={2}
                          placeholder="Section text..."
                          value={sec.body || ''}
                          onChange={(e) =>
                            updateActivePage({
                              sections: activePage.sections.map((s) =>
                                s.id === sec.id ? { ...s, body: e.target.value } : s
                              ),
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-xs text-slate-400">
                Select or create a custom page to begin building.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveContentBlocks(blocks)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Content Blocks
            </button>
          </div>
          {blocks.map((block) => (
            <div key={block.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono text-[10px]">{block.key}</span>
                  <input
                    value={block.title}
                    onChange={(e) =>
                      setBlocks((p) => p.map((b) => (b.id === block.id ? { ...b, title: e.target.value } : b)))
                    }
                    className="font-bold text-slate-100 bg-transparent border-b border-transparent focus:border-slate-600 focus:outline-hidden"
                  />
                </div>
                <select
                  value={block.status}
                  onChange={(e) =>
                    setBlocks((p) =>
                      p.map((b) =>
                        b.id === block.id ? { ...b, status: e.target.value as 'draft' | 'published' } : b
                      )
                    )
                  }
                  className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-200"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={block.body}
                onChange={(e) =>
                  setBlocks((p) => p.map((b) => (b.id === block.id ? { ...b, body: e.target.value } : b)))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
