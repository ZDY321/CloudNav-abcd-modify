import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Bot, Key, Globe, Sparkles, PauseCircle, Wrench, Box, Copy, Check, LayoutTemplate, RefreshCw, Info, Download, Sidebar, Keyboard, MousePointerClick, AlertTriangle, Package, Zap, Menu, Eye, EyeOff, Palette } from 'lucide-react';
import { AIConfig, LinkItem, Category, SiteSettings } from '../types';
import Icon from './Icon';
import IconSelector from './IconSelector';
import { normalizeSiteSettings } from '../utils/siteSettings';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: AIConfig;
  siteSettings: SiteSettings;
  onSave: (config: AIConfig, siteSettings: SiteSettings) => void;
  links: LinkItem[];
  categories: Category[];
  onUpdateLinks: (links: LinkItem[]) => void;
  authToken: string | null;
}

const getRandomColor = () => {
    const h = Math.floor(Math.random() * 360);
    const s = 70 + Math.random() * 20;
    const l = 45 + Math.random() * 15;
    return `hsl(${h}, ${s}%, ${l}%)`;
};

const generateSvgIcon = (text: string, color1: string, color2: string) => {
    let char = '';
    if (text && text.length > 0) {
        char = text.charAt(0);
        if (/^[a-zA-Z]$/.test(char)) {
            char = '云';
        }
    } else {
        char = '云';
    }
    
    const gradientId = 'g_' + Math.random().toString(36).substr(2, 9);

    const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs>
            <linearGradient id="${gradientId}" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="${color1}"/>
                <stop offset="100%" stop-color="${color2}"/>
            </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#${gradientId})" rx="16"/>
        <text x="50%" y="50%" dy=".35em" fill="white" font-family="Arial, sans-serif" font-weight="bold" font-size="32" text-anchor="middle">${char}</text>
    </svg>`.trim();

    try {
        const encoded = window.btoa(unescape(encodeURIComponent(svg)));
        return `data:image/svg+xml;base64,${encoded}`;
    } catch (e) {
        console.error("SVG Icon Generation Failed", e);
        return '';
    }
};

const SettingsModal: React.FC<SettingsModalProps> = ({ 
    isOpen, onClose, config, siteSettings, onSave, links, categories, onUpdateLinks, authToken 
}) => {
  const [activeTab, setActiveTab] = useState<'site' | 'ai' | 'tools'>('site');
  const [localConfig, setLocalConfig] = useState<AIConfig>(config);
  
  const [localSiteSettings, setLocalSiteSettings] = useState<SiteSettings>(() => normalizeSiteSettings(siteSettings));
  
  const [generatedIcons, setGeneratedIcons] = useState<string[]>([]);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const shouldStopRef = useRef(false);

  const [password, setPassword] = useState('');
  const [showToolPassword, setShowToolPassword] = useState(false);
  const [domain, setDomain] = useState('');
  const [browserType, setBrowserType] = useState<'chrome' | 'firefox'>('chrome');
  const [isZipping, setIsZipping] = useState(false);
  const [isPinnedIconSelectorOpen, setIsPinnedIconSelectorOpen] = useState(false);
  
  const [copiedStates, setCopiedStates] = useState<{[key: string]: boolean}>({});

  const updateGeneratedIcons = (text: string) => {
      const newIcons: string[] = [];
      for (let i = 0; i < 6; i++) {
          const c1 = getRandomColor();
          const h2 = (parseInt(c1.split(',')[0].split('(')[1]) + 30 + Math.random() * 30) % 360;
          const c2 = `hsl(${h2}, 70%, 50%)`;
          newIcons.push(generateSvgIcon(text, c1, c2));
      }
      setGeneratedIcons(newIcons);
  };

  useEffect(() => {
    if (isOpen) {
      setLocalConfig(config);
      const safeSettings = normalizeSiteSettings(siteSettings);
      setLocalSiteSettings(safeSettings);
      if (generatedIcons.length === 0) {
          updateGeneratedIcons(safeSettings.navTitle);
      }

      setIsProcessing(false);
      setIsZipping(false);
      setProgress({ current: 0, total: 0 });
      shouldStopRef.current = false;
      setShowToolPassword(false);
      setIsPinnedIconSelectorOpen(false);
      setDomain(window.location.origin);
      const storedToken = localStorage.getItem('cloudnav_auth_token');
      if (storedToken) setPassword(storedToken);
    }
  }, [isOpen, config, siteSettings]);

  const handleChange = (key: keyof AIConfig, value: string) => {
    setLocalConfig(prev => ({ ...prev, [key]: value }));
  };

  const handleSiteChange = async (key: keyof SiteSettings, value: any) => {
    setLocalSiteSettings(prev => {
        const next = { ...prev, [key]: value };
        
        // 如果是身份验证过期天数修改，立即保存到 KV 空间
        if (key === 'passwordExpiryDays' && authToken) {
            saveWebsiteConfigToKV(normalizeSiteSettings(next));
        }
        
        return next;
    });
  };

  // 保存网站配置到 KV 空间
  const saveWebsiteConfigToKV = async (siteSettings: SiteSettings) => {
    try {
        const response = await fetch('/api/storage', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-auth-password': authToken || ''
            },
            body: JSON.stringify({
                saveConfig: 'website',
                config: siteSettings
            })
        });
        
        if (!response.ok) {
            console.error('Failed to save website config to KV:', response.statusText);
        }
    } catch (error) {
        console.error('Error saving website config to KV:', error);
    }
  };

  const handleSave = () => {
    const normalizedSiteSettings = normalizeSiteSettings(localSiteSettings);
    onSave(localConfig, normalizedSiteSettings);
    if (authToken) {
        saveWebsiteConfigToKV(normalizedSiteSettings);
    }
    onClose();
  };

  const handleBulkGenerate = async () => {
    if (!localConfig.apiKey) {
        alert("请先配置并保存 API Key");
        return;
    }

    const missingLinks = links.filter(l => !l.description);
    if (missingLinks.length === 0) {
        alert("所有链接都已有描述！");
        return;
    }

    if (!confirm(`发现 ${missingLinks.length} 个链接缺少描述，确定要使用 AI 自动生成吗？这可能需要一些时间。`)) return;

    setIsProcessing(true);
    shouldStopRef.current = false;
    setProgress({ current: 0, total: missingLinks.length });
    
    let currentLinks = [...links];
    const { generateLinkDescription } = await import('../services/geminiService');

    for (let i = 0; i < missingLinks.length; i++) {
        if (shouldStopRef.current) break;

        const link = missingLinks[i];
        try {
            const desc = await generateLinkDescription(link.title, link.url, localConfig);
            currentLinks = currentLinks.map(l => l.id === link.id ? { ...l, description: desc } : l);
            onUpdateLinks(currentLinks);
            setProgress({ current: i + 1, total: missingLinks.length });
        } catch (e) {
            console.error(`Failed to generate for ${link.title}`, e);
        }
    }

    setIsProcessing(false);
  };

  const handleCopy = (text: string, key: string) => {
      navigator.clipboard.writeText(text);
      setCopiedStates(prev => ({ ...prev, [key]: true }));
      setTimeout(() => {
          setCopiedStates(prev => ({ ...prev, [key]: false }));
      }, 2000);
  };

  const handleDownloadFile = (filename: string, content: string) => {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
  };

  const getManifestJson = () => {
    const json: any = {
        manifest_version: 3,
        name: (localSiteSettings.navTitle || "CloudNav") + " Pro",
        version: "7.6",
        minimum_chrome_version: "116",
        description: "CloudNav - 极速侧边栏与智能收藏",
        permissions: ["activeTab", "scripting", "sidePanel", "storage", "favicon", "contextMenus", "notifications", "tabs"],
        background: {
            service_worker: "background.js"
        },
        action: {
            default_title: "打开侧边栏 (Ctrl+Shift+E)"
        },
        side_panel: {
            default_path: "sidebar.html"
        },
        icons: {
            "128": "icon.png"
        },
        commands: {
          "_execute_action": {
            "suggested_key": {
              "default": "Ctrl+Shift+E",
              "mac": "Command+Shift+E"
            },
            "description": "打开 CloudNav 侧边栏"
          }
        }
    };
    
    if (browserType === 'firefox') {
        json.browser_specific_settings = {
            gecko: {
                id: "cloudnav@example.com",
                strict_min_version: "109.0"
            }
        };
    }
    
    return JSON.stringify(json, null, 2);
  };

  const extConfigLiteral = JSON.stringify({
    apiBase: domain,
    appUrl: typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '',
    password
  });

  const extBackgroundJs = `// background.js - CloudNav Assistant v7.6
const CONFIG = ${extConfigLiteral};

let linkCache = [];
let categoryCache = [];
let cacheInitialized = false;

const DEFAULT_ACTION_TITLE = "打开侧边栏 (Ctrl+Shift+E)";
const SIDEBAR_PATH = 'sidebar.html';
const MULTI_PART_TLDS = new Set([
  'ac.jp', 'ac.uk',
  'co.jp', 'co.kr', 'co.uk',
  'com.au', 'com.br', 'com.cn', 'com.hk', 'com.mx', 'com.sg', 'com.tr', 'com.tw',
  'edu.cn', 'edu.hk',
  'gen.tr', 'go.jp', 'gov.cn', 'gov.hk', 'gov.uk',
  'idv.hk', 'idv.tw',
  'mil.cn',
  'ne.jp', 'ne.kr', 'net.au', 'net.cn', 'net.hk', 'net.sg', 'net.tw', 'net.uk',
  'or.jp', 'or.kr', 'org.au', 'org.cn', 'org.hk', 'org.mx', 'org.sg', 'org.tw', 'org.uk',
  're.kr'
]);

async function ensureSidePanelReady() {
  await Promise.allSettled([
    chrome.sidePanel.setOptions({ path: SIDEBAR_PATH, enabled: true }),
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
  ]);
}

ensureSidePanelReady().catch(() => {});

chrome.runtime.onInstalled.addListener(async () => {
  await ensureSidePanelReady();
  refreshUiFromCache();
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureSidePanelReady();
  refreshUiFromCache();
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.cloudnav_data) {
        refreshUiFromCache();
    }
});

async function refreshCache() {
    const data = await chrome.storage.local.get('cloudnav_data');
    linkCache = data && data.cloudnav_data && Array.isArray(data.cloudnav_data.links)
        ? data.cloudnav_data.links
        : [];
    categoryCache = data && data.cloudnav_data && Array.isArray(data.cloudnav_data.categories)
        ? data.cloudnav_data.categories
        : [];
    cacheInitialized = true;
    return;
}

async function ensureCache() {
    if (!cacheInitialized) {
        await refreshCache();
    }
}

async function refreshUiFromCache() {
    await refreshCache();
    buildMenus();
    await refreshAllTabBadges();
    await refreshActiveTabUi();
}

const windowPorts = {};

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'cloudnav_sidebar') return;
  port.onMessage.addListener((msg) => {
    if (msg.type === 'init' && msg.windowId) {
      windowPorts[msg.windowId] = port;
      port.onDisconnect.addListener(() => {
        if (windowPorts[msg.windowId] === port) {
          delete windowPorts[msg.windowId];
        }
      });
    }
  });
});

chrome.action.onClicked.addListener(async (tab) => {
    const windowId = tab.windowId;
    if (typeof windowId !== 'number') return;
    const existingPort = windowPorts[windowId];

    if (existingPort) {
        try {
            existingPort.postMessage({ action: 'close_panel' });
        } catch (e) {
            delete windowPorts[windowId];
            try {
                await ensureSidePanelReady();
                await chrome.sidePanel.open({ windowId });
            } catch (openError) {
                console.error('Failed to reopen sidebar', openError);
            }
        }
    } else {
        try {
            await ensureSidePanelReady();
            await chrome.sidePanel.open({ windowId: windowId });
        } catch (e) {
            console.error('Failed to open sidebar', e);
        }
    }
});

function buildMenus() {
    chrome.contextMenus.removeAll(() => {
        chrome.contextMenus.create({
            id: "cloudnav_root",
            title: "⚡ 保存到 CloudNav",
            contexts: ["page", "link", "action"]
        });

        chrome.contextMenus.create({
            id: "cloudnav_root_pin",
            title: "📌 保存并置顶",
            contexts: ["page", "link", "action"]
        });

        if (categoryCache.length > 0) {
            categoryCache.forEach(cat => {
                // 创建一级分类菜单
                chrome.contextMenus.create({
                    id: \`save_to::\${encodeURIComponent(cat.id)}\`,
                    parentId: "cloudnav_root",
                    title: cat.name,
                    contexts: ["page", "link", "action"]
                });
                chrome.contextMenus.create({
                    id: \`pin_to::\${encodeURIComponent(cat.id)}\`,
                    parentId: "cloudnav_root_pin",
                    title: cat.name,
                    contexts: ["page", "link", "action"]
                });
                
                // 附加分类也作为可选目标；服务端会保留当前主分类并写入附加分类
                if (categoryCache.length > 1) {
                    categoryCache.filter(additionalCat => additionalCat.id !== cat.id).forEach(additionalCat => {
                        chrome.contextMenus.create({
                            id: \`save_to::\${encodeURIComponent(cat.id)}::additional::\${encodeURIComponent(additionalCat.id)}\`,
                            parentId: \`save_to::\${encodeURIComponent(cat.id)}\`,
                            title: \`附加到：\${additionalCat.name}\`,
                            contexts: ["page", "link", "action"]
                        });
                        (additionalCat.subcategories || []).forEach(additionalSubCat => {
                            chrome.contextMenus.create({
                                id: \`save_to::\${encodeURIComponent(cat.id)}::additionalSub::\${encodeURIComponent(additionalCat.id)}::\${encodeURIComponent(additionalSubCat.id)}\`,
                                parentId: \`save_to::\${encodeURIComponent(cat.id)}\`,
                                title: \`附加到：\${additionalCat.name} / \${additionalSubCat.name}\`,
                                contexts: ["page", "link", "action"]
                            });
                        });
                    });
                }

                // 如果有二级分类，创建子菜单
                if (cat.subcategories && cat.subcategories.length > 0) {
                    cat.subcategories.forEach(subCat => {
                        chrome.contextMenus.create({
                            id: \`save_to::\${encodeURIComponent(cat.id)}::sub::\${encodeURIComponent(subCat.id)}\`,
                            parentId: \`save_to::\${encodeURIComponent(cat.id)}\`,
                            title: subCat.name,
                            contexts: ["page", "link", "action"]
                        });
                        chrome.contextMenus.create({
                            id: \`pin_to::\${encodeURIComponent(cat.id)}::sub::\${encodeURIComponent(subCat.id)}\`,
                            parentId: \`pin_to::\${encodeURIComponent(cat.id)}\`,
                            title: subCat.name,
                            contexts: ["page", "link", "action"]
                        });
                    });
                }
            });
        } else {
            chrome.contextMenus.create({
                id: "save_to::common",
                parentId: "cloudnav_root",
                title: "默认分类",
                contexts: ["page", "link", "action"]
            });
            chrome.contextMenus.create({
                id: "pin_to::common",
                parentId: "cloudnav_root_pin",
                title: "默认分类",
                contexts: ["page", "link", "action"]
            });
        }
    });
}

function normalizeUrl(url) {
    const meta = getUrlMatchMeta(url);
    return meta ? meta.normalizedUrl : '';
}

function isMatchableUrl(url) {
    return /^https?:\\/\\//i.test(String(url || '').trim());
}

function isIpLikeHost(hostname) {
    return /^(?:\\d{1,3}\\.){3}\\d{1,3}$/.test(hostname) || hostname.includes(':');
}

function getRegistrableDomain(hostname) {
    const safeHostname = String(hostname || '').trim().toLowerCase().replace(/^\\.+|\\.+$/g, '');
    if (!safeHostname) return '';
    if (safeHostname === 'localhost' || isIpLikeHost(safeHostname)) return safeHostname;

    const labels = safeHostname.split('.').filter(Boolean);
    if (labels.length <= 2) return safeHostname;

    const tail = labels.slice(-2).join('.');
    if (MULTI_PART_TLDS.has(tail) && labels.length >= 3) {
        return labels.slice(-3).join('.');
    }

    return labels.slice(-2).join('.');
}

function getUrlMatchMeta(url) {
    const safeUrl = String(url || '').trim();
    if (!safeUrl) return null;

    try {
        const parsed = new URL(isMatchableUrl(safeUrl) ? safeUrl : ('https://' + safeUrl));
        const pathname = (parsed.pathname || '/').replace(/\\/$/, '') || '/';
        const rawHostname = String(parsed.hostname || '').trim().toLowerCase().replace(/\\.$/, '');
        const hostname = rawHostname.replace(/^www\\./, '');

        return {
            normalizedUrl: \`\${parsed.origin.toLowerCase()}\${pathname}\${parsed.search}\`,
            pathname,
            hostname,
            siteKey: getRegistrableDomain(hostname)
        };
    } catch (e) {
        return {
            normalizedUrl: safeUrl.replace(/\\/$/, '').toLowerCase(),
            pathname: '',
            hostname: '',
            siteKey: ''
        };
    }
}

function getAllLinkUrls(link) {
    const extraUrls = Array.isArray(link && link.urls)
        ? link.urls.map(item => item && item.url).filter(Boolean)
        : [];
    return [link && link.url, ...extraUrls].filter(Boolean);
}

function findExactLinkByUrl(url) {
    const normalizedUrl = normalizeUrl(url);
    if (!normalizedUrl) return null;
    return linkCache.find(link =>
        getAllLinkUrls(link).some(candidate => normalizeUrl(candidate) === normalizedUrl)
    ) || null;
}

function isRootPathMatch(meta) {
    return !!(meta && meta.pathname === '/');
}

function buildMatchState(type, link) {
    return { type, link };
}

function getLinkMatchState(url) {
    const targetMeta = getUrlMatchMeta(url);
    if (!targetMeta) return null;

    let rootMatch = null;
    let siteMatch = null;

    for (const link of linkCache) {
        const candidates = getAllLinkUrls(link);
        for (const candidate of candidates) {
            const candidateMeta = getUrlMatchMeta(candidate);
            if (!candidateMeta) continue;

            if (targetMeta.normalizedUrl && candidateMeta.normalizedUrl && targetMeta.normalizedUrl === candidateMeta.normalizedUrl) {
                return buildMatchState('exact', link);
            }

            const sameHost = !!(
                targetMeta.hostname &&
                candidateMeta.hostname &&
                targetMeta.hostname === candidateMeta.hostname
            );

            const sameBaseSite = !!(
                targetMeta.siteKey &&
                candidateMeta.siteKey &&
                targetMeta.siteKey === candidateMeta.siteKey &&
                candidateMeta.hostname === candidateMeta.siteKey
            );

            if (!sameHost && !sameBaseSite) continue;

            if (!rootMatch && isRootPathMatch(candidateMeta)) {
                rootMatch = buildMatchState('root', link);
                continue;
            }

            if (!siteMatch) {
                siteMatch = buildMatchState('site', link);
            }
        }
    }

    return rootMatch || siteMatch;
}

function getMenuTitles(matchType) {
    if (matchType === 'exact') {
        return {
            save: "✅ 已添加 - 保存到 CloudNav",
            pin: "✅ 已添加 - 保存并置顶"
        };
    }

    if (matchType === 'root') {
        return {
            save: "🏠 根目录已添加 - 保存到 CloudNav",
            pin: "🏠 根目录已添加 - 保存并置顶"
        };
    }

    if (matchType === 'site') {
        return {
            save: "🌐 同站已添加 - 保存到 CloudNav",
            pin: "🌐 同站已添加 - 保存并置顶"
        };
    }

    return {
        save: "⚡ 保存到 CloudNav",
        pin: "📌 保存并置顶"
    };
}

function getActionBadgeState(matchType) {
    if (matchType === 'exact') {
        return {
            text: '已',
            color: '#16a34a',
            title: '当前网址已添加到 CloudNav'
        };
    }

    if (matchType === 'root') {
        return {
            text: '根',
            color: '#2563eb',
            title: '当前网站根目录已添加到 CloudNav'
        };
    }

    if (matchType === 'site') {
        return {
            text: '站',
            color: '#f59e0b',
            title: '当前网站已有相关页面添加到 CloudNav'
        };
    }

    return {
        text: '',
        color: '#64748b',
        title: DEFAULT_ACTION_TITLE
    };
}
function updateMenuTitle(url) {
    const match = isMatchableUrl(url) ? getLinkMatchState(url) : null;
    const titles = getMenuTitles(match && match.type);
    chrome.contextMenus.update("cloudnav_root", { title: titles.save }, () => {
        if (chrome.runtime.lastError) { }
    });
    chrome.contextMenus.update("cloudnav_root_pin", { title: titles.pin }, () => {
        if (chrome.runtime.lastError) { }
    });
}
function setActionBadge(tabId, matchType) {
    if (typeof tabId !== 'number') return;
    const badgeState = getActionBadgeState(matchType);

    chrome.action.setBadgeText({ tabId, text: badgeState.text }, () => {
        if (chrome.runtime.lastError) { }
    });

    chrome.action.setTitle({
        tabId,
        title: badgeState.title
    }, () => {
        if (chrome.runtime.lastError) { }
    });

    chrome.action.setBadgeBackgroundColor({ tabId, color: badgeState.color }, () => {
        if (chrome.runtime.lastError) { }
    });
}
async function updateTabUi(tab, updateMenu = true) {
    if (!tab || typeof tab.id !== 'number') return;
    await ensureCache();

    const currentUrl = tab.url || '';
    const match = isMatchableUrl(currentUrl) ? getLinkMatchState(currentUrl) : null;

    if (updateMenu && tab.active) {
        updateMenuTitle(currentUrl);
    }

    setActionBadge(tab.id, match && match.type);
}
async function refreshActiveTabUi() {
    try {
        let tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        if (!tabs.length) {
            tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        }
        if (tabs[0]) {
            await updateTabUi(tabs[0]);
        }
    } catch (e) { }
}

async function refreshAllTabBadges() {
    try {
        const tabs = await chrome.tabs.query({});
        await Promise.all(
            tabs
                .filter(tab => typeof tab.id === 'number')
                .map(tab => updateTabUi(tab, false))
        );
    } catch (e) { }
}

chrome.tabs.onActivated.addListener(async (activeInfo) => {
   try {
       const tab = await chrome.tabs.get(activeInfo.tabId);
       await updateTabUi(tab);
   } catch(e){}
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
   if (changeInfo.url || changeInfo.status === 'complete') {
       updateTabUi({ ...tab, id: tabId, url: tab.url || changeInfo.url });
   }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (String(info.menuItemId).startsWith("save_to::")) {
        const idParts = String(info.menuItemId).replace("save_to::", "").split("::");
        const catId = decodeURIComponent(idParts[0] || '');
        const additionalCategoryId = idParts[1] === 'additional' ? decodeURIComponent(idParts[2] || '') : null;
        const additionalSubCategoryId = idParts[1] === 'additionalSub' ? decodeURIComponent(idParts[3] || '') : null;
        const additionalSubCategoryCategoryId = idParts[1] === 'additionalSub' ? decodeURIComponent(idParts[2] || '') : null;
        const subCatId = idParts[1] === 'sub' ? decodeURIComponent(idParts[2] || '') : null;
        const title = tab.title;
        const url = info.linkUrl || tab.url;
        saveLink(title, url, catId, subCatId, '', undefined, additionalCategoryId ? [{ categoryId: additionalCategoryId }] : (additionalSubCategoryCategoryId ? [{ categoryId: additionalSubCategoryCategoryId, subCategoryId: additionalSubCategoryId }] : []));
    } else if (String(info.menuItemId).startsWith("pin_to::")) {
        const idParts = String(info.menuItemId).replace("pin_to::", "").split("::");
        const catId = decodeURIComponent(idParts[0] || '');
        const additionalCategoryId = idParts[1] === 'additional' ? decodeURIComponent(idParts[2] || '') : null;
        const additionalSubCategoryId = idParts[1] === 'additionalSub' ? decodeURIComponent(idParts[3] || '') : null;
        const additionalSubCategoryCategoryId = idParts[1] === 'additionalSub' ? decodeURIComponent(idParts[2] || '') : null;
        const subCatId = idParts[1] === 'sub' ? decodeURIComponent(idParts[2] || '') : null;
        const title = tab.title;
        const url = info.linkUrl || tab.url;
        saveLink(title, url, catId, subCatId, '', true, additionalCategoryId ? [{ categoryId: additionalCategoryId }] : (additionalSubCategoryCategoryId ? [{ categoryId: additionalSubCategoryCategoryId, subCategoryId: additionalSubCategoryId }] : []));
    }
});

async function saveLink(title, url, categoryId, subCategoryId = null, icon = '', pinned = undefined, additionalCategoryLocations = []) {
    if (!CONFIG.password) {
        notify('保存失败', '未配置密码，请先在侧边栏登录。');
        return;
    }

    const matchedLink = findExactLinkByUrl(url);
    const requestUrl = matchedLink && matchedLink.url ? matchedLink.url : url;
    // When the context-menu action explicitly adds a secondary category,
    // keep an existing link's primary category unchanged.
    const primaryCategoryId = matchedLink && Array.isArray(additionalCategoryLocations) && additionalCategoryLocations.length > 0
        ? matchedLink.categoryId
        : categoryId;
    const existingLocations = matchedLink && Array.isArray(matchedLink.additionalCategoryLocations)
        ? matchedLink.additionalCategoryLocations
        : (matchedLink && Array.isArray(matchedLink.additionalCategoryIds) ? matchedLink.additionalCategoryIds.map(categoryId => ({ categoryId })) : []);
    const nextAdditionalCategoryLocations = [...existingLocations, ...(Array.isArray(additionalCategoryLocations) ? additionalCategoryLocations : [])]
        .filter(location => location && location.categoryId && location.categoryId !== primaryCategoryId)
        .filter((location, index, all) => all.findIndex(item => item.categoryId === location.categoryId && (item.subCategoryId || '') === (location.subCategoryId || '')) === index);
    const nextAdditionalCategoryIds = Array.from(new Set(nextAdditionalCategoryLocations.map(location => location.categoryId)));
    const nextSubCategoryId = matchedLink && Array.isArray(additionalCategoryLocations) && additionalCategoryLocations.length > 0
        ? (matchedLink.subCategoryId || null)
        : subCategoryId;

    if (!icon && matchedLink && matchedLink.icon) {
        icon = matchedLink.icon;
    }

    if (!icon) {
        try {
            const u = new URL(requestUrl);
            icon = \`https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=\${encodeURIComponent(u.origin)}&size=128\`;
        } catch(e){}
    }

    try {
        const payload = {
            title: title || '未命名',
            url: requestUrl,
            categoryId: primaryCategoryId,
            subCategoryId: nextSubCategoryId,
            additionalCategoryLocations: nextAdditionalCategoryLocations,
            additionalCategoryIds: nextAdditionalCategoryIds,
            icon: icon
        };

        if (typeof pinned === 'boolean') {
            payload.pinned = pinned;
        }

        const res = await fetch(\`\${CONFIG.apiBase}/api/link\`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'x-auth-password': CONFIG.password
            },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            notify('保存成功', pinned === true ? '已保存并置顶' : \`已保存到 CloudNav\`);
            chrome.runtime.sendMessage({ type: 'refresh' }).catch(() => {});
            if (matchedLink) {
                linkCache = linkCache.map(link => link.id === matchedLink.id ? {
                    ...link,
                    title: title || link.title,
                    url: requestUrl,
                    categoryId: primaryCategoryId,
                    subCategoryId: nextSubCategoryId || undefined,
                    additionalCategoryLocations: nextAdditionalCategoryLocations.length > 0 ? nextAdditionalCategoryLocations : undefined,
                    additionalCategoryIds: nextAdditionalCategoryIds.length > 0 ? nextAdditionalCategoryIds : undefined,
                    icon,
                    pinned: typeof pinned === 'boolean' ? pinned : link.pinned
                } : link);
            } else {
                const newLink = { id: Date.now().toString(), title, url: requestUrl, categoryId: primaryCategoryId, subCategoryId: nextSubCategoryId || undefined, additionalCategoryLocations: nextAdditionalCategoryLocations.length > 0 ? nextAdditionalCategoryLocations : undefined, additionalCategoryIds: nextAdditionalCategoryIds.length > 0 ? nextAdditionalCategoryIds : undefined, icon, pinned: pinned === true };
                linkCache.unshift(newLink);
            }
            refreshActiveTabUi();
        } else {
            notify('保存失败', \`服务器错误: \${res.status}\`);
        }
    } catch (e) {
        notify('保存失败', '网络请求错误');
    }
}

function notify(title, message) {
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icon.png',
        title: title,
        message: message,
        priority: 1
    });
}
`;

  const extSidebarHtml = `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        :root {
            --bg: #ffffff;
            --panel: #f8fafc;
            --text: #1e293b;
            --border: #e2e8f0;
            --hover: #f1f5f9;
            --accent: #2563eb;
            --accent-soft: rgba(37, 99, 235, 0.08);
            --muted: #64748b;
            --success: #15803d;
            --warn: #b45309;
            --danger: #dc2626;
        }
        @media (prefers-color-scheme: dark) {
            :root {
                --bg: #0f172a;
                --panel: #111c33;
                --text: #f1f5f9;
                --border: #334155;
                --hover: #1e293b;
                --accent: #60a5fa;
                --accent-soft: rgba(96, 165, 250, 0.12);
                --muted: #94a3b8;
                --success: #4ade80;
                --warn: #f59e0b;
                --danger: #f87171;
            }
        }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); padding-bottom: 20px; width: 100%; }
        .header { position: sticky; top: 0; padding: 10px 12px; background: var(--bg); border-bottom: 1px solid var(--border); z-index: 20; display: flex; gap: 8px; }
        .search-input { flex: 1; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--hover); color: var(--text); outline: none; font-size: 13px; }
        .search-input:focus { border-color: var(--accent); }
        .refresh-btn { width: 34px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); background: var(--hover); border-radius: 8px; color: var(--muted); cursor: pointer; transition: all 0.2s; }
        .refresh-btn:hover { color: var(--accent); border-color: var(--accent); }
        .refresh-btn:active { transform: scale(0.96); }
        .rotating { animation: spin 1s linear infinite; }
        @keyframes spin { 100% { transform: rotate(360deg); } }
        .page-editor { margin: 12px; padding: 12px; border: 1px solid var(--border); border-radius: 14px; background: linear-gradient(180deg, var(--accent-soft), transparent 72%), var(--panel); }
        .editor-head { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
        .editor-title { font-size: 14px; font-weight: 700; line-height: 1.2; }
        .editor-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .editor-status { font-size: 11px; color: var(--muted); line-height: 1.45; }
        .editor-status[data-tone="success"] { color: var(--success); }
        .editor-status[data-tone="warn"] { color: var(--warn); }
        .editor-status[data-tone="error"] { color: var(--danger); }
        .duplicate-note { display: inline-flex; align-items: center; border-radius: 999px; padding: 3px 8px; font-size: 10px; font-weight: 600; line-height: 1.2; color: var(--muted); background: rgba(100, 116, 139, 0.12); }
        .duplicate-note[data-kind="exact"] { color: var(--success); background: rgba(34, 197, 94, 0.14); }
        .duplicate-note[data-kind="root"] { color: var(--accent); background: var(--accent-soft); }
        .duplicate-note[data-kind="site"] { color: var(--warn); background: rgba(180, 83, 9, 0.12); }
        .duplicate-note[data-kind="duplicate"] { color: var(--danger); background: rgba(220, 38, 38, 0.1); }
        .form-row { margin-bottom: 8px; }
        .form-row-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
        .form-row-head span { font-size: 12px; font-weight: 600; color: var(--muted); }
        .form-input, .form-select, .form-textarea { width: 100%; border: 1px solid var(--border); background: var(--bg); color: var(--text); border-radius: 8px; padding: 8px 10px; font-size: 13px; outline: none; }
        .form-input:focus, .form-select:focus, .form-textarea:focus { border-color: var(--accent); }
        .form-textarea { min-height: 64px; resize: vertical; }
        .form-toggle { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid var(--border); background: var(--bg); color: var(--text); border-radius: 8px; font-size: 13px; cursor: pointer; user-select: none; }
        .additional-category-toggle { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0; padding: 10px 11px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); list-style: none; cursor: pointer; user-select: none; transition: border-color 0.15s, background 0.15s; }
        .additional-category-toggle:hover, .additional-category-toggle:focus-visible { border-color: var(--accent); background: var(--accent-soft); }
        .additional-category-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        .additional-category-toggle::-webkit-details-marker { display: none; }
        .additional-category-heading { display: flex; flex: 1; flex-direction: column; gap: 3px; min-width: 0; }
        .additional-category-title-row { display: flex; align-items: center; gap: 7px; }
        .additional-category-toggle .additional-category-title { color: var(--text); font-size: 13px; font-weight: 700; line-height: 1.2; }
        .additional-category-heading .additional-category-count { display: inline-flex; align-items: center; border-radius: 999px; padding: 2px 7px; background: var(--hover); color: var(--muted); font-size: 10px; font-weight: 700; line-height: 1.2; white-space: nowrap; }
        #additionalCategoryWrap.has-selection .additional-category-count { background: var(--accent); color: #fff; }
        .additional-category-heading > .additional-category-summary { overflow: hidden; color: var(--muted); font-size: 10px; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
        .additional-category-toggle .additional-category-action { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 5px; border-radius: 999px; padding: 6px 9px; background: var(--accent); color: #fff; font-size: 11px; font-weight: 700; line-height: 1; }
        .additional-category-action > span { color: #fff; font-size: 11px; font-weight: 700; }
        .additional-category-arrow { width: 12px; height: 12px; transition: transform 0.15s; }
        #additionalCategoryWrap[open] .additional-category-toggle { border-color: var(--accent); border-radius: 10px 10px 0 0; }
        #additionalCategoryWrap[open] .additional-category-arrow { transform: rotate(180deg); }
        .additional-category-hint { margin: 0; padding: 8px 10px; border-right: 1px solid var(--accent); border-left: 1px solid var(--accent); background: var(--accent-soft); color: var(--muted); font-size: 10px; line-height: 1.45; }
        .additional-category-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; padding: 0 8px 8px; border: 1px solid var(--accent); border-top: 0; border-radius: 0 0 10px 10px; background: var(--panel); }
        .additional-category-option { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 7px 8px; border: 1px solid var(--border); border-radius: 8px; color: var(--text); font-size: 12px; }
        .additional-category-option.is-selected { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
        .additional-category-option label { display: flex; align-items: center; gap: 6px; min-width: 0; cursor: pointer; }
        .additional-category-option input { flex: 0 0 auto; margin: 0; accent-color: var(--accent); }
        .additional-category-sub { width: 100%; padding: 5px 6px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg); color: var(--text); font-size: 11px; }
        .additional-category-option:hover { border-color: var(--accent); background: var(--accent-soft); }
        .additional-category-option span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .form-toggle input { margin: 0; }
        .form-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
        .primary-btn, .secondary-btn { border: 1px solid var(--border); border-radius: 10px; padding: 9px 10px; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
        .primary-btn { background: var(--accent); color: white; border-color: transparent; }
        .primary-btn:hover { filter: brightness(1.05); }
        .primary-btn:disabled { opacity: 0.65; cursor: not-allowed; }
        .secondary-btn { background: var(--bg); color: var(--text); }
        .secondary-btn:hover { border-color: var(--accent); color: var(--accent); }
        .inline-btn { display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: 999px; padding: 4px 9px; font-size: 11px; font-weight: 600; line-height: 1.2; white-space: nowrap; cursor: pointer; transition: all 0.2s; background: var(--bg); color: var(--accent); }
        .inline-btn:hover { border-color: var(--accent); background: var(--accent-soft); }
        .existing-records { display: none; margin-bottom: 12px; border: 1px solid var(--border); border-radius: 12px; padding: 10px; background: rgba(255, 255, 255, 0.45); backdrop-filter: blur(6px); }
        .existing-records-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
        .existing-records-title { font-size: 12px; font-weight: 700; color: var(--text); }
        .existing-records-subtitle { margin-top: 4px; font-size: 11px; line-height: 1.5; color: var(--muted); }
        .existing-records-body { display: flex; flex-direction: column; gap: 10px; }
        .existing-group { display: flex; flex-direction: column; gap: 8px; }
        .existing-group-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .existing-group-label { font-size: 11px; font-weight: 700; color: var(--muted); letter-spacing: 0.02em; text-transform: uppercase; }
        .existing-group-count { font-size: 11px; color: var(--muted); }
        .existing-item { border: 1px solid var(--border); border-radius: 10px; padding: 10px; background: var(--bg); display: flex; flex-direction: column; gap: 8px; }
        .existing-item.active { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent-soft); background: linear-gradient(180deg, var(--accent-soft), transparent 70%), var(--bg); }
        .existing-item-main { display: flex; gap: 8px; align-items: flex-start; }
        .existing-item-icon { width: 18px; height: 18px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; margin-top: 2px; }
        .existing-item-icon img { width: 100%; height: 100%; object-fit: contain; }
        .existing-item-title { font-size: 13px; font-weight: 600; line-height: 1.35; color: var(--text); }
        .existing-item-meta { display: flex; flex-direction: column; gap: 4px; margin-top: 4px; }
        .existing-item-location { font-size: 11px; font-weight: 600; color: var(--accent); }
        .existing-item-url { font-size: 11px; line-height: 1.45; color: var(--muted); word-break: break-all; }
        .existing-item-actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(72px, 1fr)); gap: 6px; }
        .existing-item-actions .inline-btn { padding: 4px 8px; font-size: 10.5px; }
        .existing-item-actions .inline-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .existing-item-actions .inline-btn.primary-inline { background: var(--accent); color: #fff; border-color: transparent; }
        .existing-item-actions .inline-btn.primary-inline:hover { filter: brightness(1.05); background: var(--accent); }
        .existing-item-actions .inline-btn.danger-inline { color: var(--danger); }
        .existing-item-actions .inline-btn.danger-inline:hover { border-color: var(--danger); background: rgba(220, 38, 38, 0.08); }
        .alt-url-hint { margin-top: 6px; font-size: 11px; line-height: 1.5; color: var(--muted); }
        .url-input-row { display: flex; gap: 8px; align-items: center; }
        .url-input-row .form-input { flex: 1; min-width: 0; }
        .alt-url-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
        .alt-url-item { border: 1px solid var(--border); border-radius: 10px; padding: 8px; background: var(--bg); }
        .alt-url-grid { display: grid; grid-template-columns: minmax(96px, 0.95fr) minmax(0, 1.8fr) 32px 32px; gap: 6px; align-items: center; }
        .alt-url-label-select { cursor: pointer; }
        .alt-url-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
        .alt-url-default { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); cursor: pointer; user-select: none; }
        .alt-url-default input { margin: 0; }
        .icon-btn { width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--muted); cursor: pointer; transition: all 0.2s; }
        .icon-btn:hover { border-color: var(--danger); color: var(--danger); }
        .icon-btn.alt-url-open:hover { border-color: var(--accent); color: var(--accent); }
        .content { padding: 0 8px; }
        .cat-group { margin-bottom: 4px; }
        .cat-header { padding: 8px 10px; font-size: 13px; font-weight: 600; color: var(--text); cursor: pointer; display: flex; align-items: center; gap: 8px; border-radius: 8px; user-select: none; transition: background 0.1s; }
        .cat-header:hover { background: var(--hover); }
        .cat-arrow { width: 14px; height: 14px; color: var(--muted); transition: transform 0.2s; }
        .cat-header.active .cat-arrow { transform: rotate(90deg); color: var(--accent); }
        .cat-links { display: none; padding-left: 8px; margin-bottom: 8px; }
        .cat-header.active + .cat-links { display: block; }
        .link-item { display: flex; align-items: center; gap: 8px; padding: 7px 8px; border-radius: 8px; text-decoration: none; color: var(--text); transition: background 0.1s; border-left: 2px solid transparent; }
        .link-item:hover { background: var(--hover); border-left-color: var(--accent); }
        .link-icon { width: 16px; height: 16px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
        .link-icon img { width: 100%; height: 100%; object-fit: contain; }
        .link-info { min-width: 0; flex: 1; }
        .link-title { font-size: 13px; font-weight: 400; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2; }
        .link-meta { margin-top: 2px; color: var(--muted); font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .empty { text-align: center; padding: 20px; color: var(--muted); font-size: 12px; }
        .loading { display: flex; justify-content: center; padding: 40px; color: var(--accent); font-size: 12px; }
    </style>
</head>
<body>
    <div class="header">
        <input type="text" id="search" class="search-input" placeholder="搜索..." autocomplete="off">
        <button id="refresh" class="refresh-btn" title="同步最新数据">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
        </button>
    </div>
    <div class="page-editor">
        <div class="editor-head">
            <div class="editor-title">保存当前网页</div>
            <div class="editor-meta">
                <div id="duplicateNote" class="duplicate-note" style="display:none;"></div>
                <button id="openExistingRecord" class="inline-btn" type="button" style="display:none;">查看记录</button>
            </div>
            <div id="pageStatus" class="editor-status">准备读取当前标签页...</div>
        </div>
        <div id="existingRecords" class="existing-records" style="display:none;"></div>
        <div class="form-row"><input id="pageTitle" class="form-input" type="text" placeholder="网页标题"></div>
        <div class="form-row">
            <div class="url-input-row">
                <input id="pageUrl" class="form-input" type="text" placeholder="网页地址">
                <button id="openMainUrl" class="inline-btn" type="button">直达</button>
            </div>
        </div>
        <div class="form-row">
            <div class="form-row-head">
                <span>备用网址</span>
                <button id="addAltUrl" class="inline-btn" type="button">添加备用网址</button>
            </div>
            <div class="alt-url-hint">可选添加备用网址、镜像站、发布页等，勾选后会作为默认打开地址。</div>
            <div id="altUrlList" class="alt-url-list" style="display:none;"></div>
        </div>
        <div class="form-row"><textarea id="pageDescription" class="form-textarea" placeholder="网页描述（可选）"></textarea></div>
        <div class="form-row"><select id="pageCategory" class="form-select"></select></div>
        <div class="form-row" id="subCategoryWrap" style="display:none;"><select id="pageSubCategory" class="form-select"></select></div>
        <details class="form-row" id="additionalCategoryWrap" style="display:none;"><summary class="form-row-head additional-category-toggle" aria-controls="additionalCategoryOptions"><span class="additional-category-heading"><span class="additional-category-title-row"><span class="additional-category-title">附加分类</span><span id="additionalCategoryCount" class="additional-category-count" aria-live="polite">未选择</span></span><span id="additionalCategorySummary" class="additional-category-summary">可添加到其他分类，主分类保持不变</span></span><span class="additional-category-action"><span id="additionalCategoryAction">选择</span><svg class="additional-category-arrow" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="m5 7.5 5 5 5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></summary><p class="additional-category-hint">可勾选多个其他分类，也可以指定附加到该分类下的二级分类。</p><div id="additionalCategoryOptions" class="additional-category-options" role="group" aria-label="选择附加分类"></div></details>
        <div class="form-row"><input id="pageIcon" class="form-input" type="text" placeholder="图标地址（可选）"></div>
        <div class="form-row">
            <label class="form-toggle" title="置顶后会显示在首页顶部的「置顶/常用」区域">
                <input id="pagePinned" type="checkbox" />
                <span>置顶到首页（常用）</span>
            </label>
        </div>
        <div class="form-actions">
            <button id="fillCurrent" class="secondary-btn" type="button">读取当前页</button>
            <button id="saveCurrent" class="primary-btn" type="button">新建记录</button>
        </div>
    </div>
    <div id="content" class="content">
        <div class="loading">初始化...</div>
    </div>
    <script src="sidebar.js"></script>
</body>
</html>`;

  const extSidebarJs = `const CONFIG = ${extConfigLiteral};
const CACHE_KEY = 'cloudnav_data';
const ALT_URL_LABELS = ['主站', '备用站', '主题贴', '镜像站', '发布页', '官网', '下载页', '文档', 'API'];
const DEFAULT_ALT_URL_LABEL = '主题贴';

let port = null;
try {
    port = chrome.runtime.connect({ name: 'cloudnav_sidebar' });
    chrome.windows.getCurrent((win) => {
        if (win && port) {
            port.postMessage({ type: 'init', windowId: win.id });
        }
    });

    port.onMessage.addListener((msg) => {
        if (msg.action === 'close_panel') {
            window.close();
        }
    });
} catch(e) {
    console.error('Connection failed', e);
}

document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('content');
    const searchInput = document.getElementById('search');
    const refreshBtn = document.getElementById('refresh');
    const pageStatus = document.getElementById('pageStatus');
    const duplicateNote = document.getElementById('duplicateNote');
    const openExistingRecordBtn = document.getElementById('openExistingRecord');
    const existingRecords = document.getElementById('existingRecords');
    const titleInput = document.getElementById('pageTitle');
    const urlInput = document.getElementById('pageUrl');
    const openMainUrlBtn = document.getElementById('openMainUrl');
    const descriptionInput = document.getElementById('pageDescription');
    const categorySelect = document.getElementById('pageCategory');
    const subCategoryWrap = document.getElementById('subCategoryWrap');
    const subCategorySelect = document.getElementById('pageSubCategory');
    const additionalCategoryWrap = document.getElementById('additionalCategoryWrap');
    const additionalCategoryOptions = document.getElementById('additionalCategoryOptions');
    const additionalCategoryCount = document.getElementById('additionalCategoryCount');
    const additionalCategorySummary = document.getElementById('additionalCategorySummary');
    const additionalCategoryAction = document.getElementById('additionalCategoryAction');
    const addAltUrlBtn = document.getElementById('addAltUrl');
    const altUrlList = document.getElementById('altUrlList');
    const iconInput = document.getElementById('pageIcon');
    const pinnedInput = document.getElementById('pagePinned');
    const fillCurrentBtn = document.getElementById('fillCurrent');
    const saveCurrentBtn = document.getElementById('saveCurrent');

    const showFatalError = (message) => {
        const safeMessage = String(message || 'Unknown error')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

        if (container) {
            container.innerHTML = \`<div class="empty" style="color:#ef4444">初始化失败: \${safeMessage}<br>请重新生成扩展后再试</div>\`;
        }
        if (pageStatus) {
            pageStatus.textContent = '初始化失败，请检查扩展配置。';
            pageStatus.dataset.tone = 'error';
        }
    };

    try {
        if (
            !container ||
            !searchInput ||
            !refreshBtn ||
            !pageStatus ||
            !duplicateNote ||
            !openExistingRecordBtn ||
            !existingRecords ||
            !titleInput ||
            !urlInput ||
            !openMainUrlBtn ||
            !descriptionInput ||
            !categorySelect ||
            !subCategoryWrap ||
            !subCategorySelect ||
            !additionalCategoryWrap ||
            !additionalCategoryOptions ||
            !additionalCategoryCount ||
            !additionalCategorySummary ||
            !additionalCategoryAction ||
            !addAltUrlBtn ||
            !altUrlList ||
            !iconInput ||
            !pinnedInput ||
            !fillCurrentBtn ||
            !saveCurrentBtn
        ) {
            throw new Error('Sidebar DOM unavailable');
        }

    let allLinks = [];
    let allCategories = [];
    let expandedCats = new Set();
    let currentAltUrls = [];
    let customAltLabelIds = new Set();
    let editingLinkId = '';
    let currentAdditionalCategoryLocations = [];
    let isSavingCurrent = false;
    let lastSavedFeedback = null;
    let currentExistingRecordState = { groups: [], total: 0, primaryLink: null };
    let existingRecordsExpanded = false;
    let deletingLinkIds = new Set();

    const escapeHtml = (value = '') => String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const ensureProtocol = (value = '') => {
        const trimmed = String(value || '').trim();
        if (!trimmed) return '';
        if (/^https?:\\/\\//i.test(trimmed)) return trimmed;
        return 'https://' + trimmed;
    };

    const openPreviewUrl = (value = '') => {
        const target = ensureProtocol(value);
        if (!target) return;
        window.open(target, '_blank', 'noopener,noreferrer');
    };

    const getExistingRecordUrl = (link) => {
        if (!link || !link.id || !CONFIG.appUrl) return '';
        try {
            const target = new URL(CONFIG.appUrl);
            target.searchParams.set('focus_link', String(link.id));
            return target.toString();
        } catch (e) {
            return '';
        }
    };

    const openCloudNavRecord = (link) => {
        const targetUrl = getExistingRecordUrl(link);
        if (!targetUrl) return;

        if (chrome && chrome.tabs && chrome.tabs.create) {
            chrome.tabs.create({ url: targetUrl });
            return;
        }

        window.open(targetUrl, '_blank', 'noopener,noreferrer');
    };

    const getExistingGroupLabel = (matchType) => {
        if (matchType === 'exact') return '重复网址';
        if (matchType === 'root') return '站点根目录';
        return '同站记录';
    };

    const buildExistingRecordState = (candidateUrls = []) => {
        const normalizedCandidates = new Set((candidateUrls || []).map(normalizeUrl).filter(Boolean));
        const mainMeta = getUrlMatchMeta((candidateUrls && candidateUrls[0]) || '');
        const groupedMatches = {
            exact: new Map(),
            root: new Map(),
            site: new Map()
        };

        allLinks.forEach(link => {
            if (!link) return;

            const candidates = getAllLinkUrls(link);
            let matchType = '';

            for (const candidate of candidates) {
                const candidateMeta = getUrlMatchMeta(candidate);
                if (!candidateMeta) continue;

                if (
                    normalizedCandidates.size > 0 &&
                    candidateMeta.normalizedUrl &&
                    normalizedCandidates.has(candidateMeta.normalizedUrl)
                ) {
                    matchType = 'exact';
                    break;
                }

                if (!mainMeta) continue;

                const sameHost = !!(
                    mainMeta.hostname &&
                    candidateMeta.hostname &&
                    mainMeta.hostname === candidateMeta.hostname
                );

                const sameBaseSite = !!(
                    mainMeta.siteKey &&
                    candidateMeta.siteKey &&
                    mainMeta.siteKey === candidateMeta.siteKey &&
                    candidateMeta.hostname === candidateMeta.siteKey
                );

                if (!sameHost && !sameBaseSite) continue;

                if (!matchType && isRootPathMatch(candidateMeta)) {
                    matchType = 'root';
                    continue;
                }

                if (!matchType) {
                    matchType = 'site';
                }
            }

            if (matchType) {
                groupedMatches[matchType].set(link.id, link);
            }
        });

        const groups = ['exact', 'root', 'site']
            .map(type => ({
                type,
                links: Array.from(groupedMatches[type].values()).sort((a, b) => {
                    const aTime = Number(a && a.createdAt) || 0;
                    const bTime = Number(b && b.createdAt) || 0;
                    return bTime - aTime;
                })
            }))
            .filter(group => group.links.length > 0);

        return {
            groups,
            total: groups.reduce((sum, group) => sum + group.links.length, 0),
            primaryLink: groups[0] && groups[0].links[0] ? groups[0].links[0] : null
        };
    };

    const renderExistingRecords = () => {
        if (!existingRecords) return;

        if (!existingRecordsExpanded || !currentExistingRecordState.total) {
            existingRecords.style.display = 'none';
            existingRecords.innerHTML = '';
            return;
        }

        existingRecords.style.display = 'block';
        existingRecords.innerHTML = \`
            <div class="existing-records-head">
                <div>
                    <div class="existing-records-title">已收录记录</div>
                    <div class="existing-records-subtitle">当前网页在 CloudNav 中命中 \${currentExistingRecordState.total} 条相关记录，可在侧边栏内直接查看、定位或删除。</div>
                </div>
            </div>
            <div class="existing-records-body">
                \${currentExistingRecordState.groups.map(group => \`
                    <div class="existing-group">
                        <div class="existing-group-head">
                            <span class="existing-group-label">\${escapeHtml(getExistingGroupLabel(group.type))}</span>
                            <span class="existing-group-count">\${group.links.length} 条</span>
                        </div>
                        \${group.links.map(link => {
                            const openUrl = getPreferredOpenUrl(link) || link.url || '';
                            const iconSrc = getDisplayIconUrl(openUrl || link.url || '');
                            const locationText = getLocationText(link.categoryId, link.subCategoryId);
                            const extraUrlCount = Array.isArray(link.urls) ? link.urls.length : 0;
                            const isActive = !!(editingLinkId && link.id === editingLinkId);
                            const isDeleting = deletingLinkIds.has(link.id);

                            return \`
                                <div class="existing-item \${isActive ? 'active' : ''}">
                                    <div class="existing-item-main">
                                        <div class="existing-item-icon"><img src="\${escapeHtml(iconSrc)}" /></div>
                                        <div class="link-info">
                                            <div class="existing-item-title">\${escapeHtml(link.title || link.url || '未命名网站')}</div>
                                            <div class="existing-item-meta">
                                                <div class="existing-item-location">\${escapeHtml(locationText || '未分类')}</div>
                                                <div class="existing-item-url">\${escapeHtml(openUrl || link.url || '')}\${extraUrlCount > 0 ? \`<br>另有 \${extraUrlCount} 个备用网址\` : ''}</div>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="existing-item-actions">
                                        <button class="inline-btn primary-inline existing-load-editor" type="button" data-link-id="\${escapeHtml(link.id)}">\${isActive ? '已载入' : '载入编辑'}</button>
                                        <button class="inline-btn existing-open-site" type="button" data-url="\${escapeHtml(openUrl || link.url || '')}">直达</button>
                                        \${link && link.id ? \`<button class="inline-btn existing-open-app" type="button" data-link-id="\${escapeHtml(link.id)}">定位记录</button>\` : ''}
                                        \${link && link.id ? \`<button class="inline-btn danger-inline existing-delete-record" type="button" data-link-id="\${escapeHtml(link.id)}" \${isDeleting ? 'disabled' : ''}>\${isDeleting ? '删除中...' : '删除'}</button>\` : ''}
                                    </div>
                                </div>
                            \`;
                        }).join('')}
                    </div>
                \`).join('')}
            </div>
        \`;
    };

    const updateExistingRecordAction = (recordState = null) => {
        currentExistingRecordState = recordState && recordState.total
            ? recordState
            : { groups: [], total: 0, primaryLink: null };

        if (!currentExistingRecordState.total) {
            existingRecordsExpanded = false;
            openExistingRecordBtn.style.display = 'none';
            openExistingRecordBtn.setAttribute('disabled', 'disabled');
            openExistingRecordBtn.textContent = '查看记录';
            openExistingRecordBtn.title = '';
            renderExistingRecords();
            return;
        }

        openExistingRecordBtn.style.display = 'inline-flex';
        openExistingRecordBtn.removeAttribute('disabled');
        openExistingRecordBtn.textContent = existingRecordsExpanded
            ? \`收起记录 (\${currentExistingRecordState.total})\`
            : \`查看记录 (\${currentExistingRecordState.total})\`;
        openExistingRecordBtn.title = currentExistingRecordState.primaryLink && currentExistingRecordState.primaryLink.title
            ? \`查看与「\${currentExistingRecordState.primaryLink.title}」相关的已有记录\`
            : '查看已有的网站记录';
        renderExistingRecords();
    };

    const openExistingRecord = () => {
        if (!currentExistingRecordState.total) return;
        existingRecordsExpanded = !existingRecordsExpanded;
        updateExistingRecordAction(currentExistingRecordState);
    };

    const deleteExistingRecord = async (link) => {
        if (!link || !link.id || deletingLinkIds.has(link.id)) return;

        const label = link.title || link.url || '当前记录';
        const confirmed = window.confirm(\`确定要删除「\${label}」吗？删除后网站中的对应卡片也会同步移除。\`);
        if (!confirmed) return;

        deletingLinkIds.add(link.id);
        renderExistingRecords();

        try {
            const res = await fetch(\`\${CONFIG.apiBase}/api/link\`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'x-auth-password': CONFIG.password
                },
                body: JSON.stringify({ id: link.id })
            });

            let responseData = null;
            try {
                responseData = await res.json();
            } catch (e) {
                responseData = null;
            }

            if (!res.ok) {
                throw new Error(responseData && responseData.error ? responseData.error : \`删除失败: \${res.status}\`);
            }

            if (editingLinkId === link.id) {
                editingLinkId = '';
                syncSaveActionLabel();
            }

            lastSavedFeedback = null;
            await loadData(true);
            setStatus(\`已删除「\${label}」。\`, 'success');
        } catch (e) {
            setStatus(e && e.message ? e.message : '删除失败，请稍后重试。', 'error');
        } finally {
            deletingLinkIds.delete(link.id);
            renderExistingRecords();
        }
    };

    const MULTI_PART_TLDS = new Set([
        'ac.jp', 'ac.uk',
        'co.jp', 'co.kr', 'co.uk',
        'com.au', 'com.br', 'com.cn', 'com.hk', 'com.mx', 'com.sg', 'com.tr', 'com.tw',
        'edu.cn', 'edu.hk',
        'gen.tr', 'go.jp', 'gov.cn', 'gov.hk', 'gov.uk',
        'idv.hk', 'idv.tw',
        'mil.cn',
        'ne.jp', 'ne.kr', 'net.au', 'net.cn', 'net.hk', 'net.sg', 'net.tw', 'net.uk',
        'or.jp', 'or.kr', 'org.au', 'org.cn', 'org.hk', 'org.mx', 'org.sg', 'org.tw', 'org.uk',
        're.kr'
    ]);

    const normalizeUrl = (value = '') => {
        const meta = getUrlMatchMeta(value);
        return meta ? meta.normalizedUrl : '';
    };

    const isIpLikeHost = (hostname = '') => /^(?:\\d{1,3}\\.){3}\\d{1,3}$/.test(hostname) || hostname.includes(':');

    const getRegistrableDomain = (hostname = '') => {
        const safeHostname = String(hostname || '').trim().toLowerCase().replace(/^\\.+|\\.+$/g, '');
        if (!safeHostname) return '';
        if (safeHostname === 'localhost' || isIpLikeHost(safeHostname)) return safeHostname;

        const labels = safeHostname.split('.').filter(Boolean);
        if (labels.length <= 2) return safeHostname;

        const tail = labels.slice(-2).join('.');
        if (MULTI_PART_TLDS.has(tail) && labels.length >= 3) {
            return labels.slice(-3).join('.');
        }

        return labels.slice(-2).join('.');
    };

    const getUrlMatchMeta = (value = '') => {
        const safeValue = ensureProtocol(value);
        if (!safeValue) return null;
        try {
            const parsed = new URL(safeValue);
            const pathname = (parsed.pathname || '/').replace(/\\/$/, '') || '/';
            const rawHostname = String(parsed.hostname || '').trim().toLowerCase().replace(/\\.$/, '');
            const hostname = rawHostname.replace(/^www\\./, '');
            return {
                normalizedUrl: \`\${parsed.origin.toLowerCase()}\${pathname}\${parsed.search}\`,
                pathname,
                hostname,
                siteKey: getRegistrableDomain(hostname)
            };
        } catch (e) {
            return {
                normalizedUrl: safeValue.replace(/\\/$/, '').toLowerCase(),
                pathname: '',
                hostname: '',
                siteKey: ''
            };
        }
    };

    const isRootPathMatch = (meta) => !!(meta && meta.pathname === '/');

    const getMatchText = (matchType, locationText = '') => {
        const prefix = matchType === 'exact'
            ? '已添加'
            : (matchType === 'root' ? '根目录已添加' : '同站已添加');
        return locationText ? \`\${prefix}：\${locationText}\` : prefix;
    };

    const setDuplicateNote = (text = '', kind = '') => {
        duplicateNote.textContent = text;
        duplicateNote.style.display = text ? 'inline-flex' : 'none';
        if (kind) {
            duplicateNote.dataset.kind = kind;
        } else {
            duplicateNote.removeAttribute('data-kind');
        }
    };

    const getLinkMatchState = (pageUrl) => {
        const targetMeta = getUrlMatchMeta(pageUrl);
        if (!targetMeta) return null;

        let rootMatch = null;
        let siteMatch = null;

        for (const link of allLinks) {
            const candidates = getAllLinkUrls(link);
            for (const candidate of candidates) {
                const candidateMeta = getUrlMatchMeta(candidate);
                if (!candidateMeta) continue;

                if (targetMeta.normalizedUrl && candidateMeta.normalizedUrl && targetMeta.normalizedUrl === candidateMeta.normalizedUrl) {
                    return { type: 'exact', link };
                }

                const sameHost = !!(
                    targetMeta.hostname &&
                    candidateMeta.hostname &&
                    targetMeta.hostname === candidateMeta.hostname
                );

                const sameBaseSite = !!(
                    targetMeta.siteKey &&
                    candidateMeta.siteKey &&
                    targetMeta.siteKey === candidateMeta.siteKey &&
                    candidateMeta.hostname === candidateMeta.siteKey
                );

                if (!sameHost && !sameBaseSite) continue;

                if (!rootMatch && isRootPathMatch(candidateMeta)) {
                    rootMatch = { type: 'root', link };
                    continue;
                }

                if (!siteMatch) {
                    siteMatch = { type: 'site', link };
                }
            }
        }

        return rootMatch || siteMatch;
    };

    const getReadCurrentStatus = (matchType) => {
        if (matchType === 'exact') return '已读取当前页，当前网址已添加到 CloudNav。可直接修改后再次保存。';
        if (matchType === 'root') return '已读取当前页，当前网站根目录已添加到 CloudNav。当前页面可单独保存。';
        if (matchType === 'site') return '已读取当前页，CloudNav 中已有同站记录。当前页面可单独保存。';
        return '已读取当前页，可编辑后保存到指定分类。';
    };

    const setStatus = (text, tone = 'muted') => {
        pageStatus.textContent = text;
        pageStatus.dataset.tone = tone;
    };
    const getArrowIcon = () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="cat-arrow"><polyline points="9 18 15 12 9 6"></polyline></svg>';

    const getDisplayIconUrl = (pageUrl) => {
        try {
            const url = new URL(chrome.runtime.getURL('/_favicon/'));
            url.searchParams.set('pageUrl', pageUrl);
            url.searchParams.set('size', '32');
            return url.toString();
        } catch (e) {
            return '';
        }
    };

    const getCloudNavIconUrl = (pageUrl) => {
        try {
            const parsed = new URL(ensureProtocol(pageUrl));
            return \`https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=\${encodeURIComponent(parsed.origin)}&size=128\`;
        } catch (e) {
            return '';
        }
    };

    const getAllLinkUrls = (link) => {
        const extraUrls = Array.isArray(link && link.urls)
            ? link.urls.map(item => item && item.url).filter(Boolean)
            : [];
        return [link && link.url, ...extraUrls].filter(Boolean);
    };

    const getPreferredOpenUrl = (link) => {
        if (link && Array.isArray(link.urls)) {
            const defaultUrl = link.urls.find(item => item && item.isDefault && item.url);
            if (defaultUrl && defaultUrl.url) return defaultUrl.url;
        }
        return link && link.url ? link.url : '';
    };

    const findCategory = (categoryId) => allCategories.find(cat => cat.id === categoryId) || null;
    const findSubCategory = (categoryId, subCategoryId) => {
        const category = findCategory(categoryId);
        if (!category || !Array.isArray(category.subcategories)) return null;
        return category.subcategories.find(sub => sub.id === subCategoryId) || null;
    };

    const normalizeAltLabel = (value = '', fallback = DEFAULT_ALT_URL_LABEL) => {
        const label = String(value || '').trim();
        return label || fallback;
    };

    const createAltUrlItem = (item = {}) => ({
        id: item && item.id ? String(item.id) : ('url_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)),
        label: normalizeAltLabel(item && item.label),
        url: typeof (item && item.url) === 'string' ? item.url : '',
        isDefault: !!(item && item.isDefault)
    });

    const getFormUrls = () => [urlInput.value, ...currentAltUrls.map(item => item && item.url)];

    const getCandidateSignature = (urls = []) =>
        urls
            .map(normalizeUrl)
            .filter(Boolean)
            .sort()
            .join('||');

    const clearSavedFeedbackIfDirty = () => {
        if (lastSavedFeedback && lastSavedFeedback.signature !== getCandidateSignature(getFormUrls())) {
            lastSavedFeedback = null;
        }
    };

    const getPreparedAltUrls = () => {
        const mainNormalizedUrl = normalizeUrl(urlInput.value);
        const seen = new Set(mainNormalizedUrl ? [mainNormalizedUrl] : []);
        let defaultAssigned = false;

        return currentAltUrls.reduce((acc, item, index) => {
            const finalUrl = ensureProtocol(item && item.url);
            const normalizedAltUrl = normalizeUrl(finalUrl);
            if (!finalUrl || !normalizedAltUrl || seen.has(normalizedAltUrl)) {
                return acc;
            }

            seen.add(normalizedAltUrl);

            const nextItem = {
                id: item && item.id ? String(item.id) : ('url_' + Date.now() + '_' + index),
                label: normalizeAltLabel(item && item.label),
                url: finalUrl
            };

            if (item && item.isDefault && !defaultAssigned) {
                nextItem.isDefault = true;
                defaultAssigned = true;
            }

            acc.push(nextItem);
            return acc;
        }, []);
    };

    const renderAltLabelControl = (item = {}) => {
        const rawLabel = String(item && item.label ? item.label : '').trim();
        const label = normalizeAltLabel(rawLabel);
        const isCustomLabel = customAltLabelIds.has(item.id) || !ALT_URL_LABELS.includes(label);

        if (isCustomLabel) {
            const inputValue = customAltLabelIds.has(item.id) && !rawLabel ? '' : label;
            return \`<input class="form-input alt-url-label" type="text" value="\${escapeHtml(inputValue)}" placeholder="输入自定义标签">\`;
        }

        return \`<select class="form-input alt-url-label-select" title="选择标签">\${ALT_URL_LABELS.map(option => \`<option value="\${escapeHtml(option)}" \${option === label ? 'selected' : ''}>\${escapeHtml(option)}</option>\`).join('')}<option value="__custom__">自定义...</option></select>\`;
    };

    const setAltUrls = (items = []) => {
        const nextItems = Array.isArray(items) ? items.map(createAltUrlItem) : [];
        const nextIds = new Set(nextItems.map(item => item.id));
        customAltLabelIds = new Set([...customAltLabelIds].filter(id => nextIds.has(id)));
        const defaultIndex = nextItems.findIndex(item => item.isDefault);

        currentAltUrls = nextItems.map((item, index) => ({
            ...item,
            isDefault: defaultIndex === -1 ? false : index === defaultIndex
        }));

        if (!currentAltUrls.length) {
            altUrlList.style.display = 'none';
            altUrlList.innerHTML = '';
            return;
        }

        altUrlList.style.display = 'flex';
        altUrlList.innerHTML = currentAltUrls.map(item => \`
            <div class="alt-url-item" data-id="\${escapeHtml(item.id)}">
                <div class="alt-url-grid">
                    \${renderAltLabelControl(item)}
                    <input class="form-input alt-url-url" type="text" value="\${escapeHtml(item.url || '')}" placeholder="备用网址">
                    <button class="icon-btn alt-url-open" type="button" title="直达打开">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>
                    </button>
                    <button class="icon-btn alt-url-remove" type="button" title="删除备用网址">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                    </button>
                </div>
                <div class="alt-url-meta">
                    <label class="alt-url-default">
                        <input class="alt-url-default-toggle" type="checkbox" \${item.isDefault ? 'checked' : ''}>
                        <span>设为默认打开</span>
                    </label>
                </div>
            </div>
        \`).join('');
    };

    const findDuplicateLinks = (candidateUrls, ignoreLinkId = '') => {
        const normalizedCandidates = new Set((candidateUrls || []).map(normalizeUrl).filter(Boolean));
        if (normalizedCandidates.size === 0) return [];

        return allLinks.filter(link => {
            if (!link) return false;
            if (ignoreLinkId && link.id === ignoreLinkId) return false;
            return getAllLinkUrls(link).some(candidate => normalizedCandidates.has(normalizeUrl(candidate)));
        });
    };

    const findExistingLink = (pageUrl) => {
        const normalized = normalizeUrl(pageUrl);
        if (!normalized) return null;
        return allLinks.find(link =>
            getAllLinkUrls(link).some(candidate => normalizeUrl(candidate) === normalized)
        ) || null;
    };

    const getLocationText = (categoryId, subCategoryId) => {
        const category = findCategory(categoryId);
        const subCategory = findSubCategory(categoryId, subCategoryId);
        return [category ? category.name : categoryId, subCategory ? subCategory.name : '']
            .filter(Boolean)
            .join(' / ');
    };

    const updateAdditionalCategoryHeader = () => {
        const selectedCount = currentAdditionalCategoryLocations.length;
        const selectedLocations = currentAdditionalCategoryLocations.map(location =>
            getLocationText(location.categoryId, location.subCategoryId)
        );
        additionalCategoryCount.textContent = selectedCount ? '已选 ' + selectedCount + ' 项' : '未选择';
        additionalCategorySummary.textContent = selectedCount
            ? '已选位置：' + selectedLocations.join('、')
            : '可添加到其他分类，主分类保持不变';
        additionalCategoryWrap.classList.toggle('has-selection', selectedCount > 0);
        additionalCategoryAction.textContent = additionalCategoryWrap.open ? '收起' : '选择';
    };

    const getSaveActionText = () => editingLinkId ? '更新记录' : '新建记录';

    const getSavePendingText = () => editingLinkId ? '更新中...' : '新建中...';

    const syncSaveActionLabel = () => {
        saveCurrentBtn.textContent = getSaveActionText();
        saveCurrentBtn.title = editingLinkId
            ? '更新当前载入的已有记录'
            : '新建一条记录并保存到当前分类';
    };

    const loadLinkIntoEditor = (link, statusText = '已载入已有记录，可直接查看并编辑后保存。') => {
        if (!link) return;

        lastSavedFeedback = null;
        editingLinkId = link.id || '';
        titleInput.value = link.title || '';
        urlInput.value = link.url || '';
        descriptionInput.value = link.description || '';
        iconInput.value = link.icon || getCloudNavIconUrl(link.url || '');
        setAltUrls(link.urls || []);
        if (pinnedInput) pinnedInput.checked = !!link.pinned;

        const nextCategoryId = link.categoryId || categorySelect.value || ((allCategories[0] && allCategories[0].id) || 'common');
        renderCategoryOptions(nextCategoryId);
        renderSubCategoryOptions(nextCategoryId, link.subCategoryId || '');
        renderAdditionalCategoryOptions(Array.isArray(link.additionalCategoryLocations)
            ? link.additionalCategoryLocations
            : (link.additionalCategoryIds || []).map(categoryId => ({ categoryId })));
        syncSaveActionLabel();
        setStatus(statusText, 'success');
        updateDuplicateState();
    };

    const renderCategoryOptions = (selectedCategoryId) => {
        const fallbackId = selectedCategoryId || categorySelect.value || (allCategories[0] && allCategories[0].id) || 'common';
        if (allCategories.length === 0) {
            categorySelect.innerHTML = '<option value="common">常用推荐</option>';
            categorySelect.value = 'common';
            return;
        }

        categorySelect.innerHTML = allCategories
            .map(cat => \`<option value="\${escapeHtml(cat.id)}">\${escapeHtml(cat.name)}</option>\`)
            .join('');

        categorySelect.value = allCategories.some(cat => cat.id === fallbackId)
            ? fallbackId
            : allCategories[0].id;
    };

    const renderSubCategoryOptions = (selectedCategoryId, selectedSubCategoryId = '') => {
        const category = findCategory(selectedCategoryId);
        const subcategories = category && Array.isArray(category.subcategories) ? category.subcategories : [];

        if (subcategories.length === 0) {
            subCategoryWrap.style.display = 'none';
            subCategorySelect.innerHTML = '<option value="">-- 不选择 --</option>';
            return;
        }

        subCategoryWrap.style.display = 'block';
        subCategorySelect.innerHTML = '<option value="">-- 不选择 --</option>' + subcategories
            .map(sub => \`<option value="\${escapeHtml(sub.id)}">\${escapeHtml(sub.name)}</option>\`)
            .join('');
        subCategorySelect.value = subcategories.some(sub => sub.id === selectedSubCategoryId)
            ? selectedSubCategoryId
            : '';
    };

    const renderAdditionalCategoryOptions = (selectedLocations = currentAdditionalCategoryLocations) => {
        const primaryCategoryId = categorySelect.value;
        const availableCategories = allCategories.filter(cat => cat.id !== primaryCategoryId);
        currentAdditionalCategoryLocations = (selectedLocations || []).reduce((result, location) => {
            const categoryId = location && location.categoryId;
            const subCategoryId = location && location.subCategoryId;
            const category = availableCategories.find(cat => cat.id === categoryId);
            const validSub = category && Array.isArray(category.subcategories) && category.subcategories.some(sub => sub.id === subCategoryId);
            const normalized = category ? { categoryId, ...(validSub ? { subCategoryId } : {}) } : null;
            const key = normalized ? categoryId + '::' + (normalized.subCategoryId || '') : '';
            if (!normalized || result.some(item => item.categoryId + '::' + (item.subCategoryId || '') === key)) return result;
            result.push(normalized);
            return result;
        }, []);

        if (availableCategories.length === 0) {
            additionalCategoryWrap.style.display = 'none';
            additionalCategoryWrap.open = false;
            additionalCategoryOptions.innerHTML = '';
            updateAdditionalCategoryHeader();
            return;
        }

        additionalCategoryWrap.style.display = 'block';
        additionalCategoryOptions.innerHTML = availableCategories.map(cat => {
            const locations = currentAdditionalCategoryLocations.filter(location => location.categoryId === cat.id);
            const checked = locations.length > 0;
            const selectedSub = locations.find(location => location.subCategoryId)?.subCategoryId || '';
            const subOptions = Array.isArray(cat.subcategories) && cat.subcategories.length
                ? \`<select class="additional-category-sub" data-additional-category-sub="\${escapeHtml(cat.id)}" aria-label="附加分类位置：\${escapeHtml(cat.name)}"><option value="">附加到一级分类主列表</option>\${cat.subcategories.map(sub => \`<option value="\${escapeHtml(sub.id)}" \${sub.id === selectedSub ? 'selected' : ''}>附加到：\${escapeHtml(sub.name)}</option>\`).join('')}</select>\`
                : '';
            return \`<div class="additional-category-option\${checked ? ' is-selected' : ''}"><label><input type="checkbox" data-additional-category-id="\${escapeHtml(cat.id)}" aria-label="添加到分类：\${escapeHtml(cat.name)}" \${checked ? 'checked' : ''}><span>\${escapeHtml(cat.name)}</span></label>\${checked ? subOptions : ''}</div>\`;
        }).join('');
        updateAdditionalCategoryHeader();
    };

    const getSelectedAdditionalCategoryLocations = () => Array.from(
        additionalCategoryOptions.querySelectorAll('input[data-additional-category-id]:checked')
    ).map(input => {
        const categoryId = input.dataset.additionalCategoryId;
        const select = categoryId ? additionalCategoryOptions.querySelector('select[data-additional-category-sub="' + CSS.escape(categoryId) + '"]') : null;
        return categoryId ? { categoryId, ...(select && select.value ? { subCategoryId: select.value } : {}) } : null;
    }).filter(Boolean);

    const updateDuplicateState = () => {
        const candidateUrls = getFormUrls();
        const formSignature = getCandidateSignature(candidateUrls);
        const existingRecordState = buildExistingRecordState(candidateUrls);

        if (lastSavedFeedback && lastSavedFeedback.signature === formSignature) {
            const locationText = getLocationText(lastSavedFeedback.categoryId, lastSavedFeedback.subCategoryId);
            updateExistingRecordAction(existingRecordState);
            setDuplicateNote(getMatchText('exact', locationText), 'exact');
            return;
        }

        const duplicates = findDuplicateLinks(candidateUrls, editingLinkId);
        if (duplicates.length) {
            const existing = duplicates[0];
            const locationText = getLocationText(existing.categoryId, existing.subCategoryId);
            updateExistingRecordAction(existingRecordState);
            setDuplicateNote(
                duplicates.length > 1 ? \`检测到 \${duplicates.length} 个重复网站\` : getMatchText('exact', locationText),
                duplicates.length > 1 ? 'duplicate' : 'exact'
            );
            return;
        }

        const currentMatch = getLinkMatchState(urlInput.value);
        if (currentMatch && currentMatch.link) {
            const locationText = getLocationText(currentMatch.link.categoryId, currentMatch.link.subCategoryId);
            updateExistingRecordAction(existingRecordState);
            setDuplicateNote(getMatchText(currentMatch.type, locationText), currentMatch.type);
            return;
        }

        updateExistingRecordAction(existingRecordState.total ? existingRecordState : null);
        setDuplicateNote();
    };
    const toggleCat = (id) => {
        const header = document.querySelector(\`.cat-header[data-id="\${id}"]\`);
        if (!header) return;

        header.classList.toggle('active');
        if (header.classList.contains('active')) {
            expandedCats.add(id);
        } else {
            expandedCats.delete(id);
        }
    };

    const getActiveTab = async () => {
        let tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tabs || tabs.length === 0) {
            tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        }
        return tabs && tabs[0] ? tabs[0] : null;
    };

    const fillCurrentTab = async (reuseExisting = true) => {
        try {
            lastSavedFeedback = null;
            const tab = await getActiveTab();
            if (!tab || !tab.url) {
                setStatus('未找到当前标签页，请手动填写网址。', 'error');
                return;
            }

            if (/^(chrome|edge|about):\\/\\//i.test(tab.url)) {
                setStatus('当前页面不支持直接保存，请切换到普通网页。', 'error');
                return;
            }

            const matchState = reuseExisting ? getLinkMatchState(tab.url) : null;
            const existing = matchState && matchState.type === 'exact' ? matchState.link : null;
            const safeIcon = tab.favIconUrl && /^(https?:|data:)/i.test(tab.favIconUrl)
                ? tab.favIconUrl
                : getCloudNavIconUrl(tab.url);

            if (existing) {
                loadLinkIntoEditor({
                    ...existing,
                    title: existing.title || tab.title || '',
                    url: existing.url || tab.url,
                    icon: existing.icon || safeIcon
                }, getReadCurrentStatus('exact'));
            } else {
                editingLinkId = '';
                titleInput.value = tab.title || '';
                urlInput.value = tab.url;
                descriptionInput.value = '';
                iconInput.value = safeIcon;
                setAltUrls([]);
                if (pinnedInput) pinnedInput.checked = false;
                const nextCategoryId = matchState && matchState.link && matchState.link.categoryId
                    ? matchState.link.categoryId
                    : (categorySelect.value || (allCategories[0] && allCategories[0].id) || 'common');
                const nextSubCategoryId = matchState && matchState.link ? (matchState.link.subCategoryId || '') : '';
                renderCategoryOptions(nextCategoryId);
                renderSubCategoryOptions(nextCategoryId, nextSubCategoryId);
                renderAdditionalCategoryOptions(matchState && matchState.link
                    ? (matchState.link.additionalCategoryLocations || (matchState.link.additionalCategoryIds || []).map(categoryId => ({ categoryId })))
                    : []);
                syncSaveActionLabel();
                setStatus(getReadCurrentStatus(matchState && matchState.type), matchState ? 'warn' : 'success');
            }
            updateDuplicateState();
        } catch (e) {
            setStatus('读取当前标签页失败，请点击“读取当前页”重试。', 'error');
        }
    };

    const render = (filter = '') => {
        const q = String(filter || '').toLowerCase();
        const isSearching = q.length > 0;
        let html = '';
        let hasContent = false;

        allCategories.forEach(cat => {
            const catLinks = allLinks.filter(link => {
                const additionalLocations = Array.isArray(link.additionalCategoryLocations)
                    ? link.additionalCategoryLocations
                    : (link.additionalCategoryIds || []).map(categoryId => ({ categoryId }));
                if (link.categoryId !== cat.id && !additionalLocations.some(location => location.categoryId === cat.id)) return false;
                if (!q) return true;

                return String(link.title || '').toLowerCase().includes(q) ||
                    getAllLinkUrls(link).some(candidate => String(candidate || '').toLowerCase().includes(q)) ||
                    String(link.description || '').toLowerCase().includes(q);
            });

            if (catLinks.length === 0) return;
            hasContent = true;

            const isOpen = expandedCats.has(cat.id) || isSearching;
            const activeClass = isOpen ? 'active' : '';

            html += \`
            <div class="cat-group">
                <div class="cat-header \${activeClass}" data-id="\${escapeHtml(cat.id)}">
                    \${getArrowIcon()}
                    <span>\${escapeHtml(cat.name)}</span>
                </div>
                <div class="cat-links">
            \`;

            catLinks.forEach(link => {
                const openUrl = getPreferredOpenUrl(link);
                const iconSrc = getDisplayIconUrl(openUrl || link.url);
                const additionalLocations = Array.isArray(link.additionalCategoryLocations)
                    ? link.additionalCategoryLocations
                    : (link.additionalCategoryIds || []).map(categoryId => ({ categoryId }));
                const currentAdditionalLocation = additionalLocations.find(location => location.categoryId === cat.id);
                const isSecondary = link.categoryId !== cat.id;
                const primaryLocation = getLocationText(link.categoryId, link.subCategoryId);
                const hoverTitle = link.description || (isSecondary ? \`主分类：\${primaryLocation}\` : primaryLocation) || openUrl || link.url || '';
                html += \`
                    <a href="\${escapeHtml(openUrl || link.url)}" target="_blank" class="link-item" title="\${escapeHtml(hoverTitle)}">
                        <div class="link-icon"><img src="\${escapeHtml(iconSrc)}" /></div>
                        <div class="link-info">
                            <div class="link-title">\${escapeHtml(link.title || link.url)}</div>
                            \${isSecondary ? \`<div class="link-meta">位置：\${escapeHtml(currentAdditionalLocation && currentAdditionalLocation.subCategoryId ? getLocationText(cat.id, currentAdditionalLocation.subCategoryId) : cat.name)} · 主分类：\${escapeHtml(primaryLocation)}</div>\` : ''}
                        </div>
                    </a>
                \`;
            });

            html += '</div></div>';
        });

        container.innerHTML = hasContent
            ? html
            : (filter ? '<div class="empty">无搜索结果</div>' : '<div class="empty">暂无数据</div>');
    };

    const syncLocalCache = async () => {
        await chrome.storage.local.set({
            [CACHE_KEY]: {
                links: allLinks,
                categories: allCategories
            }
        });
    };

    const loadData = async (forceRefresh = false) => {
        const keepCategoryId = categorySelect.value;
        const keepSubCategoryId = subCategorySelect.value;

        try {
            if (!forceRefresh) {
                const cached = await chrome.storage.local.get(CACHE_KEY);
                if (cached[CACHE_KEY]) {
                    const data = cached[CACHE_KEY];
                    allLinks = data.links || [];
                    allCategories = data.categories || [];
                    renderCategoryOptions(keepCategoryId || ((allCategories[0] && allCategories[0].id) || 'common'));
                    renderSubCategoryOptions(categorySelect.value, keepSubCategoryId);
                    renderAdditionalCategoryOptions(currentAdditionalCategoryLocations);
                    render(searchInput.value);
                    updateDuplicateState();
                    return;
                }
            }

            refreshBtn.classList.add('rotating');
            if (!allLinks.length) {
                container.innerHTML = '<div class="loading">同步数据中...</div>';
            }

            const res = await fetch(\`\${CONFIG.apiBase}/api/storage\`, {
                headers: { 'x-auth-password': CONFIG.password }
            });

            if (!res.ok) throw new Error('Sync failed');

            const data = await res.json();
            allLinks = data.links || [];
            allCategories = data.categories || [];
            await syncLocalCache();

            renderCategoryOptions(keepCategoryId || ((allCategories[0] && allCategories[0].id) || 'common'));
            renderSubCategoryOptions(categorySelect.value, keepSubCategoryId);
            renderAdditionalCategoryOptions(currentAdditionalCategoryLocations);
            render(searchInput.value);
            updateDuplicateState();
        } catch (e) {
            if (!allLinks.length) {
                container.innerHTML = \`<div class="empty" style="color:#ef4444">加载失败: \${e.message}<br>请点击右上角刷新</div>\`;
            }
        } finally {
            refreshBtn.classList.remove('rotating');
        }
    };

    const saveCurrentPage = async () => {
        if (isSavingCurrent) return;

        if (!CONFIG.password) {
            setStatus('未检测到登录密码，请重新在 CloudNav 设置中生成扩展。', 'error');
            return;
        }

        const title = titleInput.value.trim();
        const finalUrl = ensureProtocol(urlInput.value);
        const description = descriptionInput.value.trim();
        const categoryId = categorySelect.value || ((allCategories[0] && allCategories[0].id) || 'common');
        const subCategoryId = subCategorySelect.value || '';
        const additionalCategoryLocations = getSelectedAdditionalCategoryLocations().filter(location => location.categoryId !== categoryId);
        const additionalCategoryIds = Array.from(new Set(additionalCategoryLocations.map(location => location.categoryId)));
        const icon = iconInput.value.trim() || getCloudNavIconUrl(finalUrl);
        const pinned = !!(pinnedInput && pinnedInput.checked);
        const preparedAltUrls = getPreparedAltUrls();
        const existedBeforeSave = !!editingLinkId || !!findExistingLink(finalUrl);

        if (!title || !finalUrl) {
            setStatus('标题和网址不能为空。', 'error');
            return;
        }

        const duplicateLinks = findDuplicateLinks([finalUrl, ...preparedAltUrls.map(item => item.url)], editingLinkId);
        if (duplicateLinks.length > 0) {
            const firstDuplicate = duplicateLinks[0];
            const locationText = getLocationText(firstDuplicate.categoryId, firstDuplicate.subCategoryId);
            setStatus(locationText ? \`存在重复网址：\${locationText}\` : '存在重复网址，请调整后再保存。', 'error');
            updateDuplicateState();
            return;
        }

        isSavingCurrent = true;
        saveCurrentBtn.disabled = true;
        saveCurrentBtn.textContent = getSavePendingText();
        setStatus('正在保存当前网页...', 'muted');

        try {
            const res = await fetch(\`\${CONFIG.apiBase}/api/link\`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-auth-password': CONFIG.password
                },
                body: JSON.stringify({
                    id: editingLinkId || undefined,
                    title,
                    url: finalUrl,
                    urls: preparedAltUrls,
                    description,
                    categoryId,
                    subCategoryId: subCategoryId || null,
                    additionalCategoryLocations,
                    additionalCategoryIds,
                    icon,
                    pinned
                })
            });

            let responseData = null;
            try {
                responseData = await res.json();
            } catch (e) {
                responseData = null;
            }

            if (!res.ok) {
                throw new Error(responseData && responseData.error ? responseData.error : \`服务器错误: \${res.status}\`);
            }

            if (responseData && responseData.link && responseData.link.id) {
                editingLinkId = responseData.link.id;
            }
            setAltUrls(responseData && responseData.link && Array.isArray(responseData.link.urls) ? responseData.link.urls : preparedAltUrls);
            lastSavedFeedback = {
                signature: getCandidateSignature([finalUrl, ...preparedAltUrls.map(item => item.url)]),
                isNew: !existedBeforeSave,
                categoryId,
                subCategoryId
            };
            await loadData(true);
            setStatus(existedBeforeSave ? '当前网页已更新到所选分类。' : '当前网页已添加到所选分类。', 'success');
            updateDuplicateState();
        } catch (e) {
            setStatus(e && e.message ? e.message : '保存失败，请稍后重试。', 'error');
        } finally {
            isSavingCurrent = false;
            saveCurrentBtn.disabled = false;
            syncSaveActionLabel();
        }
    };

    container.addEventListener('click', (e) => {
        const header = e.target.closest('.cat-header');
        if (header) {
            toggleCat(header.dataset.id);
        }
    });

    syncSaveActionLabel();
    await loadData();
    await fillCurrentTab();

    searchInput.addEventListener('input', (e) => render(e.target.value));
    refreshBtn.addEventListener('click', async () => {
        await loadData(true);
        updateDuplicateState();
    });
    openExistingRecordBtn.addEventListener('click', () => openExistingRecord());
    existingRecords.addEventListener('click', (e) => {
        const deleteBtn = e.target.closest('.existing-delete-record');
        if (deleteBtn) {
            const targetLinkId = deleteBtn.dataset.linkId || '';
            const targetLink = allLinks.find(link => link && link.id === targetLinkId) || null;
            if (targetLink) {
                deleteExistingRecord(targetLink);
            }
            return;
        }

        const loadEditorBtn = e.target.closest('.existing-load-editor');
        if (loadEditorBtn) {
            const targetLinkId = loadEditorBtn.dataset.linkId || '';
            const targetLink = allLinks.find(link => link && link.id === targetLinkId) || null;
            if (targetLink) {
                loadLinkIntoEditor(targetLink);
            }
            return;
        }

        const openSiteBtn = e.target.closest('.existing-open-site');
        if (openSiteBtn) {
            const targetUrl = openSiteBtn.dataset.url || '';
            if (targetUrl) {
                openPreviewUrl(targetUrl);
            }
            return;
        }

        const openAppBtn = e.target.closest('.existing-open-app');
        if (!openAppBtn) return;

        const targetLinkId = openAppBtn.dataset.linkId || '';
        const targetLink = allLinks.find(link => link && link.id === targetLinkId) || null;
        if (targetLink) {
            openCloudNavRecord(targetLink);
        }
    });
    openMainUrlBtn.addEventListener('click', () => openPreviewUrl(urlInput.value));
    fillCurrentBtn.addEventListener('click', () => fillCurrentTab(false));
    saveCurrentBtn.addEventListener('click', saveCurrentPage);
    addAltUrlBtn.addEventListener('click', () => {
        lastSavedFeedback = null;
        currentAltUrls = [...currentAltUrls, createAltUrlItem()];
        setAltUrls(currentAltUrls);
        updateDuplicateState();
        requestAnimationFrame(() => {
            const lastUrlInput = altUrlList.querySelector('.alt-url-item:last-child .alt-url-url');
            if (lastUrlInput) lastUrlInput.focus();
        });
    });
    altUrlList.addEventListener('input', (e) => {
        const row = e.target.closest('.alt-url-item');
        if (!row) return;
        const id = row.dataset.id;
        const item = currentAltUrls.find(entry => entry.id === id);
        if (!item) return;

        if (e.target.classList.contains('alt-url-label')) {
            item.label = e.target.value;
            lastSavedFeedback = null;
        } else if (e.target.classList.contains('alt-url-url')) {
            item.url = e.target.value;
            clearSavedFeedbackIfDirty();
            updateDuplicateState();
        }
    });
    altUrlList.addEventListener('change', (e) => {
        const row = e.target.closest('.alt-url-item');
        if (!row) return;
        const id = row.dataset.id;
        const item = currentAltUrls.find(entry => entry.id === id);

        if (e.target.classList.contains('alt-url-label-select')) {
            if (!item) return;
            lastSavedFeedback = null;
            if (e.target.value === '__custom__') {
                customAltLabelIds.add(id);
                item.label = '';
                setAltUrls(currentAltUrls);
                requestAnimationFrame(() => {
                    const targetRow = Array.from(altUrlList.querySelectorAll('.alt-url-item')).find(itemRow => itemRow.dataset.id === id);
                    const customInput = targetRow ? targetRow.querySelector('.alt-url-label') : null;
                    if (customInput) customInput.focus();
                });
            } else {
                customAltLabelIds.delete(id);
                item.label = e.target.value;
                setAltUrls(currentAltUrls);
            }
            return;
        }

        if (e.target.classList.contains('alt-url-default-toggle')) {
            currentAltUrls = currentAltUrls.map(item => ({
                ...item,
                isDefault: item.id === id ? !!e.target.checked : false
            }));
            lastSavedFeedback = null;
            setAltUrls(currentAltUrls);
            updateDuplicateState();
        }
    });
    altUrlList.addEventListener('focusout', (e) => {
        if (!e.target.classList.contains('alt-url-label')) return;
        const row = e.target.closest('.alt-url-item');
        if (!row) return;
        const id = row.dataset.id;
        const item = currentAltUrls.find(entry => entry.id === id);
        if (!item) return;

        const label = String(e.target.value || '').trim();
        if (!label) {
            item.label = DEFAULT_ALT_URL_LABEL;
            customAltLabelIds.delete(id);
            setAltUrls(currentAltUrls);
        } else if (ALT_URL_LABELS.includes(label)) {
            item.label = label;
            customAltLabelIds.delete(id);
            setAltUrls(currentAltUrls);
        } else {
            item.label = label;
        }
    });
    altUrlList.addEventListener('click', (e) => {
        const openBtn = e.target.closest('.alt-url-open');
        if (openBtn) {
            const row = openBtn.closest('.alt-url-item');
            if (!row) return;
            const id = row.dataset.id;
            const item = currentAltUrls.find(entry => entry.id === id);
            if (item && item.url) {
                openPreviewUrl(item.url);
            }
            return;
        }

        const removeBtn = e.target.closest('.alt-url-remove');
        if (!removeBtn) return;
        const row = removeBtn.closest('.alt-url-item');
        if (!row) return;
        const id = row.dataset.id;
        lastSavedFeedback = null;
        currentAltUrls = currentAltUrls.filter(item => item.id !== id);
        setAltUrls(currentAltUrls);
        updateDuplicateState();
    });
    categorySelect.addEventListener('change', () => {
        currentAdditionalCategoryLocations = getSelectedAdditionalCategoryLocations().filter(location => location.categoryId !== categorySelect.value);
        renderSubCategoryOptions(categorySelect.value, '');
        renderAdditionalCategoryOptions(currentAdditionalCategoryLocations);
    });
    additionalCategoryOptions.addEventListener('change', () => {
        currentAdditionalCategoryLocations = getSelectedAdditionalCategoryLocations();
        renderAdditionalCategoryOptions(currentAdditionalCategoryLocations);
    });
    additionalCategoryWrap.addEventListener('toggle', () => {
        additionalCategoryAction.textContent = additionalCategoryWrap.open ? '收起' : '选择';
    });
    urlInput.addEventListener('input', () => {
        clearSavedFeedbackIfDirty();
        updateDuplicateState();
    });

    chrome.runtime.onMessage.addListener((msg) => {
        if (msg.type === 'refresh') {
            loadData(true);
        }
    });
    } catch (e) {
        console.error('Sidebar init failed', e);
        showFatalError(e && e.message ? e.message : 'Unknown error');
    }
});`;

  const renderCodeBlock = (filename: string, code: string) => (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
        <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-700/50 px-3 py-2 border-b border-slate-200 dark:border-slate-700">
            <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-300">{filename}</span>
            <div className="flex items-center gap-2">
                <button 
                    onClick={() => handleDownloadFile(filename, code)}
                    className="text-xs flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                    title="下载文件"
                >
                    <Download size={12}/>
                    Download
                </button>
                <div className="w-px h-3 bg-slate-300 dark:bg-slate-600"></div>
                <button 
                    onClick={() => handleCopy(code, filename)}
                    className="text-xs flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                >
                    {copiedStates[filename] ? <Check size={12}/> : <Copy size={12}/>}
                    {copiedStates[filename] ? 'Copied' : 'Copy'}
                </button>
            </div>
        </div>
        <div className="bg-slate-900 p-3 overflow-x-auto">
            <pre className="text-[10px] md:text-xs font-mono text-slate-300 leading-relaxed whitespace-pre">
                {code}
            </pre>
        </div>
    </div>
  );

  const generateIconBlob = async (): Promise<Blob | null> => {
     const iconUrl = localSiteSettings.favicon;
     if (!iconUrl) return null;

     try {
         const img = new Image();
         img.crossOrigin = "anonymous";
         img.src = iconUrl;

         await new Promise((resolve, reject) => {
             img.onload = resolve;
             img.onerror = reject;
         });

         const canvas = document.createElement('canvas');
         canvas.width = 128;
         canvas.height = 128;
         const ctx = canvas.getContext('2d');
         if (!ctx) throw new Error('Canvas error');

         ctx.drawImage(img, 0, 0, 128, 128);

         return new Promise((resolve) => {
             canvas.toBlob((blob) => {
                 resolve(blob);
             }, 'image/png');
         });
     } catch (e) {
         console.error(e);
         return null;
     }
  };

  const handleDownloadIcon = async () => {
    const blob = await generateIconBlob();
    if (!blob) {
        alert("生成图片失败 (可能是跨域限制)。\n\n请尝试右键点击下方的预览图片，选择 '图片另存为...' 保存。");
        return;
    }
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = "icon.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    try {
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        
        zip.file("manifest.json", getManifestJson());
        zip.file("background.js", extBackgroundJs);
        zip.file("sidebar.html", extSidebarHtml);
        zip.file("sidebar.js", extSidebarJs);
        
        const iconBlob = await generateIconBlob();
        if (iconBlob) {
            zip.file("icon.png", iconBlob);
        } else {
            console.warn("Could not generate icon for zip");
            zip.file("icon_missing.txt", "Icon generation failed due to CORS. Please save the icon manually.");
        }

        const content = await zip.generateAsync({ type: "blob" });
        const url = window.URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = "CloudNav-Ext.zip";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
    } catch(e) {
        console.error(e);
        alert("打包下载失败");
    } finally {
        setIsZipping(false);
    }
  };

  if (!isOpen) return null;

  const tabs = [
    { id: 'site', label: '网站设置', icon: LayoutTemplate },
    { id: 'ai', label: 'AI 设置', icon: Bot },
    { id: 'tools', label: '扩展工具', icon: Wrench },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden border border-slate-200 dark:border-slate-700 flex max-h-[90vh] flex-col md:flex-row">
        
        <div className="w-full md:w-48 bg-slate-50 dark:bg-slate-800/50 border-r border-slate-200 dark:border-slate-700 flex flex-row md:flex-col p-2 gap-1 overflow-x-auto shrink-0">
            {tabs.map(tab => (
                <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        activeTab === tab.id 
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' 
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                >
                    <tab.icon size={18} />
                    {tab.label}
                </button>
            ))}
        </div>

        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-white dark:bg-slate-800">
             <div className="flex justify-between items-center p-4 border-b border-slate-200 dark:border-slate-700 shrink-0">
                <h3 className="text-lg font-semibold dark:text-white">设置</h3>
                <button onClick={onClose} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors">
                    <X className="w-5 h-5 dark:text-slate-400" />
                </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 pb-12">
                
                {activeTab === 'site' && (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">网页标题 (Title)</label>
                                <input 
                                    type="text" 
                                    value={localSiteSettings.title}
                                    onChange={(e) => handleSiteChange('title', e.target.value)}
                                    className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">导航栏标题</label>
                                <input 
                                    type="text" 
                                    value={localSiteSettings.navTitle}
                                    onChange={(e) => handleSiteChange('navTitle', e.target.value)}
                                    className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">背景主题</label>
                                <div className="grid grid-cols-3 gap-3">
                                    {([
                                        { value: 'plain', label: '纯色' },
                                        { value: 'grid', label: '简约网格' },
                                        { value: 'dots', label: '点阵' }
                                    ] as const).map(option => {
                                        const isSelected = localSiteSettings.backgroundStyle === option.value;

                                        return (
                                            <button
                                                key={option.value}
                                                type="button"
                                                aria-pressed={isSelected}
                                                onClick={() => handleSiteChange('backgroundStyle', option.value)}
                                                className={`min-w-0 rounded-lg border p-2 text-left transition-colors ${
                                                    isSelected
                                                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-slate-500'
                                                }`}
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={`site-background site-background-${option.value} block h-14 w-full rounded-md border border-slate-200 dark:border-slate-600`}
                                                />
                                                <span className={`mt-2 flex min-w-0 items-center justify-between gap-1 text-xs font-medium ${
                                                    isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-slate-600 dark:text-slate-300'
                                                }`}>
                                                    <span className="truncate">{option.label}</span>
                                                    {isSelected && <Check size={14} className="shrink-0" />}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">置顶分类图标</label>
                                <div className="flex gap-3 items-center">
                                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center border border-slate-200 dark:border-slate-600">
                                        <Icon name={localSiteSettings.pinnedCategoryIcon || 'LayoutGrid'} size={20} />
                                    </div>
                                    <input
                                        type="text"
                                        value={localSiteSettings.pinnedCategoryIcon || 'LayoutGrid'}
                                        onChange={(e) => handleSiteChange('pinnedCategoryIcon', e.target.value)}
                                        placeholder="LayoutGrid / Star / 📌"
                                        className="flex-1 p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setIsPinnedIconSelectorOpen(true)}
                                        className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:border-blue-500 rounded-lg text-slate-600 dark:text-slate-300 transition-colors"
                                        title="选择图标"
                                    >
                                        <Palette size={16} />
                                    </button>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">网站图标 (Favicon URL)</label>
                                <div className="flex gap-3 items-center">
                                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-600">
                                        {localSiteSettings.favicon ? <img src={localSiteSettings.favicon} className="w-full h-full object-cover"/> : <Globe size={20} className="text-slate-400"/>}
                                    </div>
                                    <input 
                                        type="text" 
                                        value={localSiteSettings.favicon}
                                        onChange={(e) => handleSiteChange('favicon', e.target.value)}
                                        placeholder="https://example.com/favicon.ico"
                                        className="flex-1 p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                                <div className="mt-3">
                                    <div className="flex items-center justify-between mb-2">
                                        <p className="text-xs text-slate-500">选择生成的随机图标 (点击右侧按钮刷新):</p>
                                        <button 
                                            type="button"
                                            onClick={() => updateGeneratedIcons(localSiteSettings.navTitle)}
                                            className="text-xs flex items-center gap-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 px-2 py-1 rounded transition-colors"
                                        >
                                            <RefreshCw size={12} /> 随机生成
                                        </button>
                                    </div>
                                    <div className="flex gap-2">
                                        {generatedIcons.map((icon, idx) => (
                                            <button 
                                                key={idx}
                                                onClick={() => handleSiteChange('favicon', icon)}
                                                className="w-8 h-8 rounded hover:ring-2 ring-blue-500 transition-all border border-slate-100 dark:border-slate-600"
                                            >
                                                <img src={icon} className="w-full h-full rounded" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">身份验证过期天数</label>
                                <div className="relative">
                                    <input 
                                        type="number" 
                                        min="0"
                                        value={localSiteSettings.passwordExpiryDays}
                                        onChange={(e) => handleSiteChange('passwordExpiryDays', parseInt(e.target.value) || 0)}
                                        className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                                <p className="text-xs text-slate-500 mt-1">设置为 0 表示永久不退出，默认 7 天后自动退出</p>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'ai' && (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">AI 提供商</label>
                            <select 
                                value={localConfig.provider}
                                onChange={(e) => handleChange('provider', e.target.value)}
                                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="gemini">Google Gemini</option>
                                <option value="openai">OpenAI Compatible (ChatGPT, DeepSeek, Claude...)</option>
                            </select>
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">API Key</label>
                            <div className="relative">
                                <Key size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input 
                                    type="password" 
                                    value={localConfig.apiKey}
                                    onChange={(e) => handleChange('apiKey', e.target.value)}
                                    placeholder="sk-..."
                                    className="w-full pl-10 p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                                />
                            </div>
                            <p className="text-xs text-slate-500 mt-1">Key 仅存储在本地浏览器缓存中，不会发送到我们的服务器。</p>
                        </div>

                        {localConfig.provider === 'openai' && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Base URL (API 地址)</label>
                                <input 
                                    type="text" 
                                    value={localConfig.baseUrl}
                                    onChange={(e) => handleChange('baseUrl', e.target.value)}
                                    placeholder="https://api.openai.com/v1"
                                    className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">模型名称 (Model Name)</label>
                            <input 
                                type="text" 
                                value={localConfig.model}
                                onChange={(e) => handleChange('model', e.target.value)}
                                placeholder={localConfig.provider === 'gemini' ? "gemini-2.5-flash" : "gpt-3.5-turbo"}
                                className="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                            <h4 className="text-sm font-semibold mb-2 dark:text-slate-200">批量操作</h4>
                            {isProcessing ? (
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                                        <span>正在生成描述... ({progress.current}/{progress.total})</span>
                                        <button onClick={() => { shouldStopRef.current = true; setIsProcessing(false); }} className="text-red-500 flex items-center gap-1 hover:underline">
                                            <PauseCircle size={12}/> 停止
                                        </button>
                                    </div>
                                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                        <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${(progress.current / progress.total) * 100}%` }}></div>
                                    </div>
                                </div>
                            ) : (
                                <button 
                                    onClick={handleBulkGenerate}
                                    className="flex items-center gap-2 text-sm text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 px-3 py-2 rounded-lg transition-colors border border-purple-200 dark:border-purple-800"
                                >
                                    <Sparkles size={16} /> 一键补全所有缺失的描述
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'tools' && (
                    <div className="space-y-8 animate-in fade-in duration-300">
                        
                        <div className="space-y-3">
                            <h4 className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                <span className="flex items-center justify-center w-6 h-                                -6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold">1</span>
                                输入访问密码
                            </h4>
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                <div className="space-y-3">
                                     <div>
                                        <label className="text-xs text-slate-500 mb-1 block">API 域名 (自动获取)</label>
                                        <code className="block w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-600 dark:text-slate-400 font-mono truncate">
                                            {domain}
                                        </code>
                                     </div>
                                     <div>
                                        <label className="text-xs text-slate-500 mb-1 block">访问密码 (Password)</label>
                                        <div className="flex gap-2">
                                            <div className="relative flex-1">
                                            <input
                                                type={showToolPassword ? 'text' : 'password'}
                                                value={password} 
                                                readOnly 
                                                className="w-full p-2 pr-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-sm outline-none font-mono"
                                                placeholder="未登录 / 未设置"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowToolPassword(prev => !prev)}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-blue-500 transition-colors"
                                                title={showToolPassword ? '隐藏密码' : '显示密码'}
                                            >
                                                {showToolPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                            </button>
                                            </div>
                                             <button onClick={() => handleCopy(password, 'pwd')} className="px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:border-blue-500 rounded text-slate-600 dark:text-slate-400 transition-colors">
                                                {copiedStates['pwd'] ? <Check size={16}/> : <Copy size={16}/>}
                                            </button>
                                        </div>
                                        <p className="text-[10px] text-slate-400 mt-1">此密码对应您部署时设置的 PASSWORD 环境变量。</p>
                                     </div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <h4 className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold">2</span>
                                选择浏览器类型
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                                <button 
                                    onClick={() => setBrowserType('chrome')}
                                    className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${browserType === 'chrome' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300' : 'border-slate-200 dark:border-slate-700 hover:border-blue-300 bg-white dark:bg-slate-800'}`}
                                >
                                    <span className="font-semibold">Chrome / Edge</span>
                                </button>
                                <button 
                                    onClick={() => setBrowserType('firefox')}
                                    className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${browserType === 'firefox' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300' : 'border-slate-200 dark:border-slate-700 hover:border-blue-300 bg-white dark:bg-slate-800'}`}
                                >
                                    <span className="font-semibold">Mozilla Firefox</span>
                                </button>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <h4 className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold">3</span>
                                配置步骤与代码
                            </h4>
                            
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-5 rounded-xl border border-slate-200 dark:border-slate-700">
                                <h5 className="font-semibold text-sm mb-3 dark:text-slate-200">
                                    安装指南 ({browserType === 'chrome' ? 'Chrome/Edge' : 'Firefox'}):
                                </h5>
                                <ol className="list-decimal list-inside text-sm text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed">
                                    <li>在电脑上新建文件夹 <code className="bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-xs">CloudNav-Pro</code>。</li>
                                    <li><strong>[重要]</strong> 将下方图标保存为 <code className="bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-xs">icon.png</code>。</li>
                                    <li>获取插件代码文件：
                                        <ul className="list-disc list-inside ml-4 mt-1 space-y-1 text-slate-500">
                                            <li><strong>方式一 (推荐)：</strong>点击下方的 <span className="text-blue-600 dark:text-blue-400 font-bold">"📦 一键下载所有文件"</span> 按钮，解压到该文件夹。</li>
                                            <li><strong>方式二 (备用)：</strong>分别点击下方代码块的 <Download size={12} className="inline"/> 按钮下载或复制 <code className="bg-white dark:bg-slate-900 px-1 rounded">manifest.json</code>, <code className="bg-white dark:bg-slate-900 px-1 rounded">background.js</code> 等文件到该文件夹。</li>
                                        </ul>
                                    </li>
                                    <li>
                                        打开浏览器扩展管理页面 
                                        {browserType === 'chrome' ? (
                                            <> (Chrome: <code className="select-all bg-white dark:bg-slate-900 px-1 rounded">chrome://extensions</code>)</>
                                        ) : (
                                            <> (Firefox: <code className="select-all bg-white dark:bg-slate-900 px-1 rounded">about:debugging</code>)</>
                                        )}。
                                    </li>
                                    <li className="text-blue-600 font-bold">操作关键点：</li>
                                    <li>1. 开启右上角的 "开发者模式" (Chrome)。</li>
                                    <li>2. 点击 "加载已解压的扩展程序"，选择包含上述文件的文件夹。</li>
                                    <li>3. 前往 <code className="select-all bg-white dark:bg-slate-900 px-1 rounded">chrome://extensions/shortcuts</code>。</li>
                                    <li>4. <strong>[重要]</strong> 找到 "打开 CloudNav 侧边栏"，设置快捷键 (如 Ctrl+Shift+E)。</li>
                                </ol>
                                
                                <div className="mt-4 mb-4">
                                    <button 
                                        onClick={handleDownloadZip}
                                        disabled={isZipping}
                                        className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-70 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl transition-colors shadow-lg shadow-blue-500/20"
                                    >
                                        <Package size={20} />
                                        {isZipping ? '打包中...' : '📦 一键下载所有文件 (v7.6 Pro)'}
                                    </button>
                                </div>
                                
                                <div className="p-3 bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200 rounded border border-green-200 dark:border-green-900/50 text-sm space-y-2">
                                    <div className="font-bold flex items-center gap-2"><Zap size={16}/> 完美交互方案 (v7.6):</div>
                                    <ul className="list-disc list-inside text-xs space-y-1">
                                        <li><strong>左键 / 快捷键:</strong> 稳定打开侧边栏，首次点击也可直接拉起。</li>
                                        <li><strong>网页右键:</strong> 直接展示分类列表 (支持判重警告)。</li>
                                        <li><strong>图标右键:</strong> 同上，统一为级联菜单，直接保存。</li>
                                    </ul>
                                </div>
                            </div>

                            <div className="p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                     <div className="w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-600">
                                        {localSiteSettings.favicon ? <img src={localSiteSettings.favicon} className="w-full h-full object-cover"/> : <Globe size={24} className="text-slate-400"/>}
                                    </div>
                                    <div>
                                        <div className="font-medium text-sm dark:text-white">插件图标 (icon.png)</div>
                                        <div className="text-xs text-slate-500">请保存此图片为 icon.png</div>
                                    </div>
                                </div>
                                <button 
                                    onClick={handleDownloadIcon}
                                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 dark:text-blue-400 rounded-lg transition-colors"
                                >
                                    <Download size={16} /> 下载图标
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200 pt-2 border-t border-slate-100 dark:border-slate-700">
                                    <Sidebar size={18} className="text-purple-500"/> 核心配置
                                </div>
                                {renderCodeBlock('manifest.json', getManifestJson())}
                                {renderCodeBlock('background.js', extBackgroundJs)}
                                
                                <div className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200 pt-2 border-t border-slate-100 dark:border-slate-700">
                                    <Keyboard size={18} className="text-green-500"/> 侧边栏导航功能 (Sidebar)
                                </div>
                                {renderCodeBlock('sidebar.html', extSidebarHtml)}
                                {renderCodeBlock('sidebar.js', extSidebarJs)}
                            </div>
                        </div>
                    </div>
                )}

            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end bg-slate-50 dark:bg-slate-800/50 shrink-0">
                <button 
                    onClick={handleSave}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors shadow-lg shadow-blue-500/20"
                >
                    <Save size={18} /> 保存更改
                </button>
            </div>
        </div>
      </div>
      {isPinnedIconSelectorOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">选择置顶分类图标</h3>
              <button
                type="button"
                onClick={() => setIsPinnedIconSelectorOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              <IconSelector
                onSelectIcon={(iconName) => {
                  handleSiteChange('pinnedCategoryIcon', iconName);
                  setIsPinnedIconSelectorOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsModal;
