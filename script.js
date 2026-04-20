// Tabs configuration - Wait for DOM
document.addEventListener('DOMContentLoaded', () => {
console.log('DOM loaded, initializing...');
const workspaces = document.getElementById('workspaces');
const tabsContainer = document.getElementById('tabs-container');
const addTabBtn = document.getElementById('add-tab-btn');
const urlInput = document.getElementById('url-input');
const sidePanel = document.getElementById('side-panel');
const notesArea = document.getElementById('notes-area');
const calcDisplay = document.getElementById('calc-display');

console.log('Elements found:', { workspaces: !!workspaces, tabsContainer: !!tabsContainer, addTabBtn: !!addTabBtn });

// Debug: log all clicks
document.addEventListener('click', (e) => {
    console.log('Click on:', e.target.tagName, e.target.className || '');
}, true);

let tabs = [];
let activeTabId = null;
let currentZoomFactor = 1.0;

const createTab = (url = '') => {
    const tabId = 'tab-' + Date.now();
    
    // Create tab element
    const tabEl = document.createElement('div');
    tabEl.className = 'tab';
    tabEl.id = `nav-${tabId}`;
    tabEl.innerHTML = `
        <img class="tab-favicon" src="https://www.google.com/favicon.ico">
        <span class="tab-title">New Tab</span>
        <button class="tab-close"><ion-icon name="close"></ion-icon></button>
    `;
    
    // Create webview
    const webview = document.createElement('webview');
    webview.id = tabId;
    // Set partition for persistence. All use default for now.
    webview.setAttribute('partition', 'persist:default'); 
    
    // Inject preload securely only for internal pages
    const internalPages = ['settings.html', 'history.html', 'downloads.html', 'tasks.html', 'bookmarks.html', 'extensions.html', 'themes.html', 'about.html'];
    if (url && internalPages.some(page => url.includes(page))) {
        webview.setAttribute('preload', new URL('preload.js', window.location.href).href);
    }
    
    // If URL is empty, we load a dummy url or do not load anything and show home page
    if (url) {
        webview.src = url;
    } else {
        webview.src = 'about:blank'; // Or a predefined local page
    }
    
    // Append
    tabsContainer.insertBefore(tabEl, addTabBtn);
    workspaces.appendChild(webview);
    
    const newTab = { id: tabId, el: tabEl, webview: webview, url, lastAccessed: Date.now(), isSuspended: false, suspendedUrl: '' };
    tabs.push(newTab);
    
    // Events
    tabEl.addEventListener('click', () => switchTab(tabId));
    tabEl.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        showTabGroupMenu(e, tabEl);
    });
    tabEl.querySelector('.tab-close').addEventListener('click', (e) => {
        e.stopPropagation();
        closeTab(tabId);
    });

    setupWebviewEvents(webview, newTab);
    
    switchTab(tabId);
};

const switchTab = (tabId) => {
    activeTabId = tabId;
    tabs.forEach(t => {
        if (t.id === tabId) {
            t.lastAccessed = Date.now();
            if(t.isSuspended) {
                t.isSuspended = false;
                t.webview.src = t.suspendedUrl;
                t.el.classList.remove('suspended-tab');
                let title = t.el.querySelector('.tab-title').textContent;
                if(title.startsWith('💤 ')) t.el.querySelector('.tab-title').textContent = title.substring(3);
            }
            
            t.el.classList.add('active');
            t.webview.classList.remove('hidden');
            // Show home page logic
            if(t.webview.src === 'about:blank' || !t.webview.src) {
                document.getElementById('home-page').classList.remove('hidden');
                urlInput.value = '';
                updateBookmarkIcon('');
            } else {
                document.getElementById('home-page').classList.add('hidden');
                urlInput.value = t.webview.getURL();
                updateBookmarkIcon(urlInput.value);
                t.webview.focus();
            }
        } else {
            t.el.classList.remove('active');
            t.webview.classList.add('hidden');
        }
    });
};

// Memory Saver (Tab Suspender) Interval
setInterval(() => {
    if (!window.PERF_MEM_SAVER) return; // Feature only active if globally enabled

    const SUSPEND_DELAY = 30 * 60 * 1000; // 30 minutes of inactivity
    tabs.forEach(t => {
        if(t.id !== activeTabId && !t.isSuspended) {
            if(Date.now() - t.lastAccessed > SUSPEND_DELAY) {
                const src = t.webview.src;
                if(src && src !== 'about:blank' && !src.startsWith('file:') && !src.includes('chrome-extension:')) {
                    t.suspendedUrl = src;
                    t.webview.src = 'about:blank';
                    t.isSuspended = true;
                    t.el.classList.add('suspended-tab');
                    const tEl = t.el.querySelector('.tab-title');
                    if(!tEl.textContent.startsWith('💤')) tEl.textContent = '💤 ' + tEl.textContent;
                }
            }
        }
    });
}, 60000);

const closeTab = (tabId) => {
    const index = tabs.findIndex(t => t.id === tabId);
    if (index === -1) return;
    
    const tab = tabs[index];
    tab.el.remove();
    tab.webview.remove();
    tabs.splice(index, 1);
    
    if (tabs.length === 0) {
        window.close(); // Close app if last tab is closed
    } else if (activeTabId === tabId) {
        switchTab(tabs[Math.max(0, index - 1)].id);
    }
    
    if(typeof autoSaveSession === 'function') autoSaveSession();
};

function showTabGroupMenu(e, tabEl) {
    // Remove existing menus
    const existing = document.getElementById('tab-group-menu');
    if (existing) existing.remove();
    
    const menu = document.createElement('div');
    menu.id = 'tab-group-menu';
    menu.style.position = 'fixed';
    menu.style.top = e.clientY + 'px';
    menu.style.left = e.clientX + 'px';
    menu.style.background = '#1a1a2e';
    menu.style.border = '1px solid #333';
    menu.style.padding = '5px';
    menu.style.borderRadius = '8px';
    menu.style.zIndex = '5000';
    menu.style.boxShadow = '0 5px 15px rgba(0,0,0,0.5)';
    menu.style.display = 'flex';
    menu.style.flexDirection = 'column';
    menu.style.gap = '5px';
    
    const colors = [
        {name: 'Ninguno', class: ''},
        {name: 'Estudio', class: 'tab-group-red'},
        {name: 'Gaming', class: 'tab-group-blue'},
        {name: 'Trabajo', class: 'tab-group-green'},
        {name: 'Ocio', class: 'tab-group-purple'},
        {name: 'Importante', class: 'tab-group-yellow'}
    ];
    
    colors.forEach(c => {
        const btn = document.createElement('button');
        btn.textContent = c.name;
        btn.style.background = 'transparent';
        btn.style.color = '#fff';
        btn.style.border = 'none';
        btn.style.padding = '5px 10px';
        btn.style.textAlign = 'left';
        btn.style.cursor = 'pointer';
        btn.style.borderRadius = '4px';
        btn.addEventListener('mouseover', () => btn.style.background = '#333');
        btn.addEventListener('mouseout', () => btn.style.background = 'transparent');
        
        btn.addEventListener('click', () => {
            // Remove previous color classes
            tabEl.classList.remove('tab-group-red', 'tab-group-blue', 'tab-group-green', 'tab-group-purple', 'tab-group-yellow');
            if(c.class) tabEl.classList.add(c.class);
            menu.remove();
        });
        menu.appendChild(btn);
    });
    
    document.body.appendChild(menu);
    
    const closeMenu = (ev) => {
        if (!menu.contains(ev.target)) {
            menu.remove();
            document.removeEventListener('click', closeMenu);
        }
    };
    // small timeout to avoid immediate trigger
    setTimeout(() => document.addEventListener('click', closeMenu), 50);
}

const setupWebviewEvents = (webview, tabObj) => {
    webview.addEventListener('did-start-loading', () => {
        tabObj.el.querySelector('.tab-title').textContent = 'Loading...';
    });
    
    webview.addEventListener('dom-ready', async () => {
        webview.setZoomFactor(currentZoomFactor);
        
        // Dark Reader Extension Logic
        if (window.electronAPI) {
            const isDarkReader = await window.electronAPI.getSetting('ext_dark_reader') === 'true';
            if (isDarkReader) {
                const darkCSS = `
                    html { filter: invert(1) hue-rotate(180deg) !important; background: #000 !important; }
                    img, video, iframe, canvas { filter: invert(1) hue-rotate(180deg) !important; }
                `;
                webview.insertCSS(darkCSS);
            }
        }
    });
    
    webview.addEventListener('did-stop-loading', () => {
        let tTitle = webview.getTitle();
        if (!tTitle || tTitle === 'about:blank') tTitle = 'OrionGx';
        tabObj.el.querySelector('.tab-title').textContent = tTitle;
        
        syncTabState(webview, tabObj);
        if(typeof autoSaveSession === 'function') autoSaveSession();
    });
    
    webview.addEventListener('did-navigate', (e) => syncTabState(webview, tabObj, e.url));
    webview.addEventListener('did-navigate-in-page', (e) => syncTabState(webview, tabObj, e.url));

    function syncTabState(wv, tObj, forcedUrl = null) {
        if (activeTabId === tObj.id) {
            let u = forcedUrl || wv.getURL();
            if (u === 'about:blank') u = '';
            urlInput.value = u;
            updateBookmarkIcon(u);
            
            if (u === '') {
                document.getElementById('home-page').classList.remove('hidden');
            } else {
                document.getElementById('home-page').classList.add('hidden');
            }
        }
    }
    
    webview.addEventListener('page-favicon-updated', (e) => {
        if(e.favicons && e.favicons.length > 0) {
            tabObj.el.querySelector('.tab-favicon').src = e.favicons[0];
        }
    });

    webview.addEventListener('new-window', (e) => {
        createTab(e.url);
    });

    webview.addEventListener('ipc-message', (e) => {
        if (e.channel === 'open-tab') {
            createTab(e.args[0]);
        } else if (e.channel === 'navigate-tab') {
            setTimeout(() => {
                const url = e.args[0];
                const oldTabId = Array.from(document.querySelectorAll('webview')).find(w => w === webview)?.id;
                createTab(url);
                if (oldTabId) closeTab(oldTabId);
            }, 50);
        }
    });

    webview.addEventListener('context-menu', (e) => {
        if (typeof renderContextMenu === 'function') {
            renderContextMenu(e.params, webview);
        }
    });
};

// Navigation
const getActiveWebview = () => tabs.find(t => t.id === activeTabId)?.webview;

document.getElementById('btn-back').addEventListener('click', () => {
    const wv = getActiveWebview();
    if(wv && wv.canGoBack()) { wv.focus(); setTimeout(()=>wv.goBack(), 10); }
});

document.getElementById('btn-forward').addEventListener('click', () => {
    const wv = getActiveWebview();
    if(wv && wv.canGoForward()) { wv.focus(); setTimeout(()=>wv.goForward(), 10); }
});

document.getElementById('btn-reload').addEventListener('click', () => {
    const wv = getActiveWebview();
    if(wv) { wv.focus(); setTimeout(()=>wv.reload(), 10); }
});

document.getElementById('btn-home').addEventListener('click', () => {
    createTab();
});

addTabBtn.addEventListener('click', () => createTab());

// URL bar
const engines = {
    'google': 'https://www.google.com/search?q=',
    'bing': 'https://www.bing.com/search?q=',
    'duckduckgo': 'https://duckduckgo.com/?q=',
    'yahoo': 'https://search.yahoo.com/search?p=',
    'brave': 'https://search.brave.com/search?q=',
    'ecosia': 'https://www.ecosia.org/search?q='
};
const engineIcons = {
    'google': 'https://www.google.com/favicon.ico',
    'bing': 'https://www.bing.com/favicon.ico',
    'duckduckgo': 'https://duckduckgo.com/favicon.ico',
    'yahoo': 'https://s.yimg.com/rz/l/favicon.ico',
    'brave': 'https://brave.com/favicon.ico',
    'ecosia': 'https://cdn-static.ecosia.org/assets/images/ico/favicon.ico'
};

urlInput.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
        let val = urlInput.value.trim();
        if (!val) return;
        
        let se = 'google';
        if(window.electronAPI) {
            se = await window.electronAPI.getSetting('search_engine') || 'google';
            document.getElementById('current-se-icon').src = engineIcons[se] || engineIcons['google'];
        }
        
        // Simple search vs URL logic
        if (!val.includes('.') || val.includes(' ')) {
            val = (engines[se] || engines['google']) + encodeURIComponent(val);
        } else if (!val.startsWith('http')) {
            val = 'https://' + val;
        }

        const wv = getActiveWebview();
        if (wv) {
            wv.loadURL(val);
            document.getElementById('home-page').classList.add('hidden');
            document.getElementById('search-suggestions').classList.add('hidden');
            wv.focus();
            
            // Log history
            if (window.electronAPI) {
                window.electronAPI.addHistory({ url: val, title: wv.getTitle() || val }).catch(err=>console.error(err));
            }
        }
    }
});

// Search Engine Selector Quick Cycle
document.getElementById('current-se-icon').parentElement.addEventListener('click', async () => {
    const seList = Object.keys(engines);
    let currentSE = 'google';
    if(window.electronAPI) currentSE = await window.electronAPI.getSetting('search_engine') || 'google';
    
    let nextIndex = (seList.indexOf(currentSE) + 1) % seList.length;
    let nextSE = seList[nextIndex];
    
    if(window.electronAPI) {
        await window.electronAPI.setSetting({key: 'search_engine', value: nextSE});
        document.getElementById('current-se-icon').src = engineIcons[nextSE];
        // Visual feedback
        urlInput.placeholder = `Buscar con ${nextSE.charAt(0).toUpperCase() + nextSE.slice(1)}...`;
    }
});

document.getElementById('home-search-input').addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
        let val = e.target.value.trim();
        if(!val) return;
        
        let se = 'google';
        if(window.electronAPI) se = await window.electronAPI.getSetting('search_engine') || 'google';
        
        const searchUrl = (engines[se] || engines['google']) + encodeURIComponent(val);
        const wv = getActiveWebview();
        if (wv) {
            wv.loadURL(searchUrl);
            document.getElementById('home-page').classList.add('hidden');
            document.getElementById('search-suggestions').classList.add('hidden');
            wv.focus();
        }
    }
});

// Search Suggestions
let suggestionTimeout;
const suggestionsBox = document.getElementById('search-suggestions');
urlInput.addEventListener('input', (e) => {
    clearTimeout(suggestionTimeout);
    const val = e.target.value.trim();
    if (!val || val.includes('.') || val.startsWith('http')) {
        suggestionsBox.classList.add('hidden');
        return;
    }
    suggestionTimeout = setTimeout(async () => {
        try {
            const res = await fetch(`https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(val)}`);
            const data = await res.json();
            const suggestions = (data[1] || []).slice(0, 4);
            if (suggestions.length > 0) {
                suggestionsBox.innerHTML = '';
                suggestions.forEach(sg => {
                    const div = document.createElement('div');
                    div.className = 'suggestion-item';
                    div.innerHTML = `<ion-icon name="search-outline"></ion-icon> ${sg}`;
                    div.addEventListener('click', () => {
                        urlInput.value = sg;
                        suggestionsBox.classList.add('hidden');
                        urlInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
                    });
                    suggestionsBox.appendChild(div);
                });
                suggestionsBox.classList.remove('hidden');
            } else {
                suggestionsBox.classList.add('hidden');
            }
        } catch(err) {
            suggestionsBox.classList.add('hidden');
        }
    }, 200);
});

// Hide suggest on blur
document.addEventListener('click', (e) => {
    if (!urlInput.contains(e.target) && suggestionsBox && !suggestionsBox.contains(e.target)) {
        suggestionsBox.classList.add('hidden');
    }
});

// Window controls
document.getElementById('btn-min').addEventListener('click', () => window.electronAPI && window.electronAPI.windowControl('minimize'));
document.getElementById('btn-max').addEventListener('click', () => window.electronAPI && window.electronAPI.windowControl('maximize'));
document.getElementById('btn-close').addEventListener('click', () => window.electronAPI && window.electronAPI.windowControl('close'));

// Gaming Overlay
const gamingOverlay = document.getElementById('gaming-overlay');
let overlayInterval;
let fpsFrames = 0;
let lastFpsTime = performance.now();

document.getElementById('btn-gaming-mode').addEventListener('click', () => {
    gamingOverlay.classList.toggle('hidden');
    if(!gamingOverlay.classList.contains('hidden')) {
        startOverlayStats();
    } else {
        clearInterval(overlayInterval);
    }
});
document.getElementById('close-overlay').addEventListener('click', () => {
    gamingOverlay.classList.add('hidden');
    clearInterval(overlayInterval);
});

// Calculate FPS inside renderer
let lastRAF;
function measureFPS(time) {
    fpsFrames++;
    if (time >= lastFpsTime + 1000) {
        const fpsEl = document.getElementById('stat-fps');
        if(fpsEl) fpsEl.textContent = fpsFrames;
        fpsFrames = 0;
        lastFpsTime = time;
    }
    if (!gamingOverlay.classList.contains('hidden')) {
        // Reducimos carga usando 33ms (30fps) si el Ahorro de Batería está encendido
        const targetMs = window.PERF_BATT_SAVER ? 33 : 16;
        setTimeout(() => {
            lastRAF = requestAnimationFrame(measureFPS);
        }, targetMs);
    }
}

async function startOverlayStats() {
    cancelAnimationFrame(lastRAF);
    lastRAF = requestAnimationFrame(measureFPS);
    
    // Update every 5 or 10 seconds (Battery saver mode)
    const updateRate = window.PERF_BATT_SAVER ? 10000 : 5000;
    overlayInterval = setInterval(async () => {
        if(window.electronAPI) {
            const stats = await window.electronAPI.getSystemStats();
            if(!stats.error) {
                const ramEl = document.getElementById('stat-ram');
                const cpuEl = document.getElementById('stat-cpu');
                const pingEl = document.getElementById('stat-ping');
                const rxEl = document.getElementById('stat-rx');
                if(ramEl) ramEl.textContent = `${stats.ramUsageApp} MB`;
                if(cpuEl) cpuEl.textContent = `${stats.cpuUsage}%`;
                if(pingEl) pingEl.textContent = `${stats.ping.toFixed(0)} ms`;
                if(rxEl) rxEl.textContent = `${stats.rxMbps} MB/s`;
            }
        }
    }, updateRate);
}

// Draggable overlay
let isDragging = false, dragX, dragY;
gamingOverlay.addEventListener('mousedown', (e) => {
    isDragging = true;
    const rect = gamingOverlay.getBoundingClientRect();
    dragX = e.clientX - rect.left;
    dragY = e.clientY - rect.top;
});
document.addEventListener('mousemove', (e) => {
    if(isDragging) {
        let newX = e.clientX - dragX;
        let newY = e.clientY - dragY;
        gamingOverlay.style.left = newX + 'px';
        gamingOverlay.style.top = newY + 'px';
        gamingOverlay.style.right = 'auto'; // Disable default right pinning
    }
});
document.addEventListener('mouseup', () => { isDragging = false; });

// Init browser - Handled by session restore logic at bottom

// --- NEW FEATURES ---

// 3-Dots Menu Logic
const btnMenu = document.getElementById('btn-menu');
const optionsMenu = document.getElementById('options-menu');
const btnExtensions = document.getElementById('btn-extensions');
const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
const sidebarNav = document.querySelector('.sidebar-nav');

if (btnToggleSidebar) {
    btnToggleSidebar.addEventListener('click', () => {
        sidebarNav.classList.toggle('hidden');
    });
}

if (btnExtensions) {
    btnExtensions.addEventListener('click', () => {
        createTab(new URL('extensions.html', window.location.href).href);
    });
}

btnMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    optionsMenu.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
    if (!optionsMenu.contains(e.target) && !btnMenu.contains(e.target)) {
        optionsMenu.classList.add('hidden');
    }
});

// Menu Items Actions
document.querySelectorAll('.menu-item').forEach(item => {
    item.addEventListener('click', (e) => {
        const text = e.target.innerText || e.target.textContent;
        optionsMenu.classList.add('hidden');
        if (text.includes('Nueva Pestaña')) {
            createTab();
        } else if (text.includes('Historial')) {
            createTab(new URL('history.html', window.location.href).href);
        } else if (text.includes('Descargas')) {
            createTab(new URL('downloads.html', window.location.href).href);
        } else if (text.includes('Administrador de Tareas') || text.includes('Administrador de tareas')) {
            createTab(new URL('tasks.html', window.location.href).href);
        } else if (text.includes('Favoritos')) {
            createTab(new URL('bookmarks.html', window.location.href).href);
        } else if (text.includes('Extensiones')) {
            createTab(new URL('extensions.html', window.location.href).href);
        } else if (text.includes('Temas y Apariencia')) {
            createTab(new URL('themes.html', window.location.href).href);
        } else if (text.includes('Acerca de')) {
            createTab(new URL('about.html', window.location.href).href);
        } else if (text.includes('Configuración')) {
            createTab(new URL('settings.html', window.location.href).href);
        }
    });
});

// Clock Logic
function updateClock() {
    const clockEl = document.getElementById('home-clock');
    const dateEl = document.getElementById('home-date');
    if(!clockEl || !dateEl) return;

    const now = new Date();
    let hours = now.getHours().toString().padStart(2, '0');
    let minutes = now.getMinutes().toString().padStart(2, '0');
    clockEl.textContent = `${hours}:${minutes}`;

    const options = { weekday: 'long', day: 'numeric', month: 'long' };
    let dateStr = now.toLocaleDateString('es-ES', options);
    // Capitalize first letter
    dateStr = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
    dateEl.textContent = dateStr;
}

setInterval(updateClock, 1000);
updateClock();

// Weather Widget Logic
async function fetchWeather() {
    const tempEl = document.getElementById('weather-temp');
    if(!tempEl) return;
    try {
        const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=19.43&longitude=-99.13&current_weather=true');
        if(!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        if(data.current_weather) {
            tempEl.textContent = `${data.current_weather.temperature}°C`;
            const icon = tempEl.previousElementSibling;
            if(icon) {
                const code = data.current_weather.weathercode;
                if(code <= 3) icon.name = 'sunny-outline';
                else if(code <= 60) icon.name = 'cloudy-outline';
                else icon.name = 'rainy-outline';
            }
        }
    } catch(e) {
        console.error('Weather error:', e);
        tempEl.textContent = 'API Error';
    }
}
fetchWeather();
setInterval(fetchWeather, 30 * 60 * 1000); // Every 30 mins

// Advanced Features: Shortcuts, History, Downloads
async function loadShortcuts() {
    if (!window.electronAPI) return;
    
    const dbShortcuts = await window.electronAPI.getShortcuts() || [];
    const shortcutsContainer = document.querySelector('.home-shortcuts');
    
    if (!shortcutsContainer) return; // Prevent crashes in incognito window
    
    // Clear and keep the add button
    shortcutsContainer.innerHTML = '';

    dbShortcuts.forEach(sc => {
        const scEl = document.createElement('div');
        scEl.className = 'shortcut';
        scEl.innerHTML = `
            <div class="remove-shortcut-btn" title="Eliminar"><ion-icon name="close"></ion-icon></div>
            <div class="shortcut-icon"><ion-icon name="${sc.icon || 'globe-outline'}" style="color: var(--accent-blue);"></ion-icon></div>
            <div class="shortcut-title">${sc.title}</div>
        `;
        
        scEl.querySelector('.remove-shortcut-btn').addEventListener('click', async (e) => {
            e.stopPropagation();
            if (window.electronAPI && window.electronAPI.removeShortcut) {
                await window.electronAPI.removeShortcut(sc.id);
                loadShortcuts();
            }
        });

        scEl.addEventListener('click', () => {
            const wv = getActiveWebview();
            if (wv) {
                wv.loadURL(sc.url);
                document.getElementById('home-page').classList.add('hidden');
                document.getElementById('url-input').value = sc.url;
                wv.focus();
                window.electronAPI.addHistory({ url: sc.url, title: sc.url }).catch(err=>console.error(err));
            } else {
                createTab(sc.url);
            }
        });
        shortcutsContainer.appendChild(scEl);
    });

    // Add Button
    const addBtn = document.createElement('div');
    addBtn.className = 'shortcut';
    addBtn.innerHTML = `
        <div class="shortcut-icon"><ion-icon name="add-outline" style="color: #00d2ff;"></ion-icon></div>
        <div class="shortcut-title">Añadir</div>
    `;
    addBtn.addEventListener('click', () => {
        document.getElementById('add-shortcut-panel').classList.remove('hidden');
    });
    shortcutsContainer.appendChild(addBtn);
}

// Add Shortcut Logic
const saveShortcut = document.getElementById('save-shortcut-btn');
if (saveShortcut) {
    saveShortcut.addEventListener('click', async () => {
        const title = document.getElementById('shortcut-name').value.trim();
        let url = document.getElementById('shortcut-url').value.trim();
        
        if (title && url) {
            if (!url.startsWith('http')) url = 'https://' + url;
            // Basic domain to icon mapping
            let icon = 'globe-outline';
            if(url.includes('youtube')) icon = 'logo-youtube';
            else if(url.includes('twitter')) icon = 'logo-twitter';
            else if(url.includes('github')) icon = 'logo-github';
            else if(url.includes('twitch')) icon = 'logo-twitch';

            await window.electronAPI.addShortcut({url, title, icon});
            document.getElementById('add-shortcut-panel').classList.add('hidden');
            document.getElementById('shortcut-name').value = '';
            document.getElementById('shortcut-url').value = '';
            loadShortcuts();
        }
    });
}

const cancelBtn = document.getElementById('cancel-shortcut-btn');
if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
        document.getElementById('add-shortcut-panel').classList.add('hidden');
    });
}

// Download Logic
if (window.electronAPI) {
    window.electronAPI.onDownloadStarted((data) => {
        // Automatically open downloads tab
        const dlUrl = new URL('downloads.html', window.location.href).href;
        if (!tabs.some(t => t.url === dlUrl)) {
            createTab(dlUrl);
        }
    });
}

// Bookmark State Caching
let cachedBookmarks = [];

async function refreshBookmarksCache() {
    if(window.electronAPI) {
        cachedBookmarks = await window.electronAPI.getBookmarks() || [];
    }
}

function updateBookmarkIcon(url) {
    const btn = document.querySelector('.bookmark-btn');
    if (!url || url.includes('about:blank') || url.includes('settings.html')) {
        btn.classList.remove('saved');
        btn.innerHTML = '<ion-icon name="star-outline"></ion-icon>';
        return;
    }
    const isBookmarked = cachedBookmarks.some(b => b.url === url || (b.url + '/') === url || b.url === (url + '/'));
    if(isBookmarked) {
        btn.classList.add('saved');
        btn.innerHTML = '<ion-icon name="star"></ion-icon>';
    } else {
        btn.classList.remove('saved');
        btn.innerHTML = '<ion-icon name="star-outline"></ion-icon>';
    }
}

function showToast(msg) {
    const toast = document.createElement('div');
    toast.textContent = msg;
    toast.style.cssText = 'position:fixed; bottom:20px; right:20px; background:rgba(15,15,30,0.9); border:1px solid #00d2ff; color:#fff; padding:10px 20px; border-radius:10px; z-index:9999; transition: opacity 0.5s ease; box-shadow: 0 4px 15px rgba(0,210,255,0.3);';
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(()=>toast.remove(), 500); }, 2000);
}

// Add Bookmark Button
document.querySelector('.bookmark-btn').addEventListener('click', async (e) => {
    e.preventDefault();
    const wv = getActiveWebview();
    const urlInput = document.getElementById('url-input');
    if (!window.electronAPI) return;

    try {
        let url = wv ? wv.getURL() : '';
        if (!url || url === 'about:blank') url = urlInput.value.trim();
        
        let title = wv ? wv.getTitle() : '';
        if (!title) title = url;

        if (url && !url.includes('settings.html') && !url.includes('about:blank')) {
            const isBookmarked = cachedBookmarks.some(b => b.url === url || (b.url + '/') === url || b.url === (url + '/'));
            
            // Visual pop
            const btn = document.querySelector('.bookmark-btn');
            btn.style.transform = 'scale(1.3)';
            btn.style.transition = 'transform 0.2s';
            setTimeout(() => { btn.style.transform = 'scale(1)'; }, 150);

            if (isBookmarked) {
                const existing = cachedBookmarks.find(b => b.url === url || (b.url + '/') === url || b.url === (url + '/'));
                await window.electronAPI.removeBookmark(existing.url);
                showToast('Favorito eliminado de la lista.');
            } else {
                const result = await window.electronAPI.addBookmark({ url, title });
                if (result && result.error) {
                    showToast('Error al guardar favorito: ' + result.error);
                } else {
                    showToast('Favorito guardado correctamente.');
                }
            }
            await refreshBookmarksCache();
            updateBookmarkIcon(wv ? wv.getURL() : url);
        } else {
            showToast('No se puede guardar esta página en favoritos.');
        }
        
        // CRITICAL: Return focus to the webview so it isn't frozen!
        if (wv) wv.focus();
    } catch(err) {
        console.error('Bookmark toggle error:', err);
    }
});



// --- Custom DOM Context Menu ---
function renderContextMenu(params, wv) {
    const menuEl = document.getElementById('custom-context-menu');
    if (!menuEl) return;
    
    menuEl.innerHTML = '';
    
    const addItem = (icon, text, onClick, disabled = false) => {
        const div = document.createElement('div');
        div.className = 'context-menu-item' + (disabled ? ' disabled' : '');
        div.innerHTML = `<ion-icon name="${icon}"></ion-icon> <span>${text}</span>`;
        if (!disabled) {
            div.addEventListener('click', () => {
                onClick();
                menuEl.classList.remove('show');
            });
        }
        menuEl.appendChild(div);
    };

    const addSeparator = () => {
        const div = document.createElement('div');
        div.className = 'context-menu-separator';
        menuEl.appendChild(div);
    };

    if (params.linkURL) {
        addItem('open-outline', 'Abrir enlace en nueva pestaña', () => createTab(params.linkURL));
        addItem('copy-outline', 'Copiar dirección de enlace', () => navigator.clipboard.writeText(params.linkURL));
        addSeparator();
    }
    
    if (params.mediaType === 'video' || true) { // Always show in case of hidden video players
        addItem('tv-outline', 'Reproductor Flotante (PiP)', () => {
            wv.executeJavaScript(`(function(){ 
                let v = Array.from(document.querySelectorAll('video')).find(v => !v.paused) || document.querySelector('video');
                if(v) v.requestPictureInPicture().catch(e=>console.log(e));
                else alert('No se encontró un video reproduciéndose en esta página.');
            })();`);
        });
        addSeparator();
    }
    
    addItem('arrow-back-outline', 'Atrás', () => { wv.focus(); setTimeout(()=>wv.goBack(), 10); }, !wv.canGoBack());
    addItem('arrow-forward-outline', 'Adelante', () => { wv.focus(); setTimeout(()=>wv.goForward(), 10); }, !wv.canGoForward());
    addItem('refresh-outline', 'Recargar página', () => { wv.focus(); setTimeout(()=>wv.reload(), 10); });
    addSeparator();
    
    if (params.editFlags) {
        addItem('cut-outline', 'Cortar', () => { wv.focus(); setTimeout(()=>wv.cut(), 10); }, !params.editFlags.canCut);
        addItem('copy-outline', 'Copiar', () => { wv.focus(); setTimeout(()=>wv.copy(), 10); }, !params.editFlags.canCopy);
        addItem('clipboard-outline', 'Pegar', () => { wv.focus(); setTimeout(()=>wv.paste(), 10); }, !params.editFlags.canPaste);
        addSeparator();
    }
    
    addItem('code-slash-outline', 'Inspeccionar Elemento', () => { wv.focus(); setTimeout(()=>wv.inspectElement(params.x, params.y), 10); });

    // Positioning
    const navbarHeight = document.querySelector('.navbar')?.offsetHeight || 50;
    let finalX = params.x;
    let finalY = params.y + navbarHeight;
    
    // Pre-calculate to avoid clipping boundaries
    menuEl.classList.remove('hidden'); // allow layout tracking
    setTimeout(() => {
        if (finalX + menuEl.offsetWidth > window.innerWidth) finalX = window.innerWidth - menuEl.offsetWidth - 5;
        if (finalY + menuEl.offsetHeight > window.innerHeight) finalY = window.innerHeight - menuEl.offsetHeight - 5;
        menuEl.style.left = finalX + 'px';
        menuEl.style.top = finalY + 'px';
        menuEl.classList.add('show');
    }, 10);
}

document.addEventListener('click', (e) => {
    const menuEl = document.getElementById('custom-context-menu');
    if (menuEl && menuEl.classList.contains('show') && !menuEl.contains(e.target)) {
        menuEl.classList.remove('show');
        setTimeout(() => menuEl.classList.add('hidden'), 200);
    }
});

// Themes & Appearance Logic
function applyTheme(theme) {
    const root = document.documentElement;
    if (theme === 'light') {
        root.style.setProperty('--bg-dark', '#f4f5f7');
        root.style.setProperty('--bg-panel', 'rgba(255, 255, 255, 0.9)');
        root.style.setProperty('--text-main', '#1a1a1a');
        root.style.setProperty('--text-muted', '#666');
        root.style.setProperty('--accent-blue', '#0056b3');
        document.body.style.background = '#f4f5f7';
    } else if (theme === 'matrix') {
        root.style.setProperty('--bg-dark', '#000000');
        root.style.setProperty('--bg-panel', 'rgba(0, 20, 0, 0.9)');
        root.style.setProperty('--text-main', '#00ff00');
        root.style.setProperty('--text-muted', '#007700');
        root.style.setProperty('--accent-blue', '#00ff00');
        document.body.style.background = '#000000';
    } else if (theme === 'cyberpunk') {
        root.style.setProperty('--bg-dark', '#0d0d0d');
        root.style.setProperty('--bg-panel', 'rgba(20, 0, 15, 0.9)');
        root.style.setProperty('--text-main', '#fdf500');
        root.style.setProperty('--text-muted', '#ff007f');
        root.style.setProperty('--accent-blue', '#ff007f');
        document.body.style.background = 'linear-gradient(45deg, #0d0d0d, #200015)';
    } else if (theme === 'ocean') {
        root.style.setProperty('--bg-dark', '#021024');
        root.style.setProperty('--bg-panel', 'rgba(5, 44, 77, 0.85)');
        root.style.setProperty('--text-main', '#e0f7fa');
        root.style.setProperty('--text-muted', '#4dd0e1');
        root.style.setProperty('--accent-blue', '#00bcd4');
        document.body.style.background = 'linear-gradient(180deg, #021024, #052c4d)';
    } else if (theme === 'dracula') {
        root.style.setProperty('--bg-dark', '#282a36');
        root.style.setProperty('--bg-panel', 'rgba(68, 71, 90, 0.85)');
        root.style.setProperty('--text-main', '#f8f8f2');
        root.style.setProperty('--text-muted', '#6272a4');
        root.style.setProperty('--accent-blue', '#bd93f9');
        document.body.style.background = '#282a36';
} else {
        // Default space
        root.style.setProperty('--bg-dark', '#0a0a16');
        root.style.setProperty('--bg-panel', 'rgba(20, 20, 35, 0.85)');
        root.style.setProperty('--text-main', '#f0f0f5');
        root.style.setProperty('--text-muted', '#9fa0b5');
        root.style.setProperty('--accent-blue', '#00d2ff');
        document.body.style.background = 'radial-gradient(ellipse at bottom, #1b2735 0%, #090a0f 100%)';
    }
}

// --- Dynamic Sound Effects (GX Style) ---
let audioCtx = null;
function initAudio() {
    if(!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playBeep(freq, type, duration, vol) {
    if(!audioCtx) return;
    if(audioCtx.state === 'suspended') audioCtx.resume();
    let osc = audioCtx.createOscillator();
    let gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

function playHoverSound() { playBeep(600, 'sine', 0.1, 0.005); }
function playClickSound() { playBeep(900, 'triangle', 0.1, 0.02); }
function playTypingSound() { playBeep(300, 'square', 0.05, 0.01); }

document.addEventListener('mouseover', (e) => {
    if(e.target.tagName === 'BUTTON' || (e.target.classList && e.target.classList.contains('menu-item')) || (e.target.classList && e.target.classList.contains('side-tab-btn'))) {
        initAudio();
        playHoverSound();
    }
});

document.addEventListener('mousedown', (e) => {
    if((e.target.tagName === 'BUTTON' || (e.target.classList && e.target.classList.contains('menu-item')) || (e.target.classList && e.target.classList.contains('side-tab-btn'))) || e.target.closest('button')) {
        initAudio();
        playClickSound();
    }
});

document.addEventListener('keydown', (e) => {
    if(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        initAudio();
        // Ignore modifiers
        if(e.key !== 'Shift' && e.key !== 'Control' && e.key !== 'Alt') playTypingSound();
    }
});


if(window.electronAPI && window.electronAPI.onThemeChanged) {
    window.electronAPI.onThemeChanged((data) => {
        if(data.key === 'orion_theme') applyTheme(data.value);
        if(data.key === 'orion_bg') {
            const hPage = document.getElementById('home-page');
            const vid = document.getElementById('live-wallpaper');
            if(data.value) {
                if((data.value.endsWith('.mp4') || data.value.endsWith('.webm')) && !window.IS_INCOGNITO) {
                    if(vid) { vid.src = data.value; vid.style.display = 'block'; }
                    if(hPage) hPage.style.background = 'transparent';
                } else {
                    if(vid) { vid.style.display = 'none'; vid.src = ''; }
                    if(hPage) hPage.style.background = `url('${data.value}') center/cover no-repeat`;
                }
            } else {
                if(vid) { vid.style.display = 'none'; vid.src = ''; }
                if(hPage) hPage.style.background = 'radial-gradient(ellipse at center, #1b2735 0%, #090a0f 100%)';
            }
        }
    });
}

// Orion Run - Offline Minigame
window.addEventListener('offline', () => {
    // Abrir Orion Run en una nueva pestaña
    const runUrl = new URL('orion_run.html', window.location.href).href;
    // Check if it's already open
    let runTab = tabs.find(t => t.url === runUrl);
    if (!runTab) {
        createTab(runUrl);
    } else {
        switchTab(runTab.id);
    }
});

window.addEventListener('online', () => {
    // Cuando vuelve la conexión
    const runUrl = new URL('orion_run.html', window.location.href).href;
    const runTab = tabs.find(t => t.url === runUrl);
    if(runTab) {
        closeTab(runTab.id);
    }
});


// Global Keyboard Shortcuts
if (window.electronAPI) {
    if (window.electronAPI.onOpenUrl) {
        window.electronAPI.onOpenUrl((url) => {
            createTab(url);
        });
    }
    
    if (window.electronAPI.onKeyboardShortcut) {
        window.electronAPI.onKeyboardShortcut((action) => {
        const wv = getActiveWebview();
        switch (action) {
            case 'new-tab':
                createTab();
                break;
            case 'close-tab':
                if (activeTabId) closeTab(activeTabId);
                break;
            case 'reload':
                if (wv) wv.reload();
                break;
            case 'history':
                createTab(new URL('history.html', window.location.href).href);
                break;
            case 'downloads':
                createTab(new URL('downloads.html', window.location.href).href);
                break;
            case 'bookmarks':
                createTab(new URL('bookmarks.html', window.location.href).href);
                break;
            case 'devtools':
                if (wv) wv.openDevTools();
                break;
            case 'zoom-reset':
                updateZoom(1.0);
                break;
            case 'zoom-in':
                updateZoom(currentZoomFactor + 0.1);
                break;
            case 'zoom-out':
                updateZoom(currentZoomFactor - 0.1);
                break;
            case 'toggle-sidepanel':
                toggleSidePanel('notes');
                break;
        }
    });
    }
}

async function updateZoom(factor) {
    currentZoomFactor = Math.max(0.5, Math.min(3.0, factor));
    document.body.style.zoom = currentZoomFactor;
    
    // Apply to all open webviews
    tabs.forEach(t => {
        if(t.webview) t.webview.setZoomFactor(currentZoomFactor);
    });

    if(window.electronAPI) {
        await window.electronAPI.setSetting({key: 'orion_zoom', value: currentZoomFactor.toFixed(2)});
    }
}

// Screenshot Tool
document.getElementById('btn-screenshot').addEventListener('click', async () => {
    const wv = getActiveWebview();
    if(wv && window.electronAPI) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const fileName = `OrionGx_Capture_${timestamp}.png`;
        const wcId = wv.getWebContentsId();
        
        await window.electronAPI.saveScreenshot({ wcId, name: fileName });
        alert(`Captura guardada en Descargas: ${fileName}`);
    }
});

// Incognito Mode
document.getElementById('menu-incognito').addEventListener('click', () => {
    if(window.electronAPI) window.electronAPI.openIncognito();
    document.getElementById('options-menu').classList.add('hidden');
});

if(window.electronAPI) {
    window.electronAPI.onIsIncognito((isInc) => {
        if(isInc) document.body.classList.add('incognito');
    });
}

// Incognito Exit Logic
const btnExitIncognito = document.getElementById('btn-exit-incognito');
if (btnExitIncognito) {
    btnExitIncognito.addEventListener('click', () => {
        window.close();
    });
}

// Side Panel Logic
const toggleSidePanel = (targetSection) => {
    const isCollapsed = sidePanel.classList.contains('collapsed');
    
    // Check what is currently active BEFORE changing anything
    const activeSection = document.querySelector('.side-section.active');
    const currentActive = activeSection ? activeSection.id.replace('side-', '') : null;

    if (!isCollapsed && (targetSection === currentActive || !targetSection)) {
        // Toggle OFF (Collapse)
        sidePanel.classList.add('collapsed');
        document.querySelectorAll('.sidebar-nav button').forEach(b => b.classList.remove('active'));
    } else if (targetSection) {
        // Toggle ON or Switch target
        sidePanel.classList.remove('collapsed');
        
        document.querySelectorAll('.sidebar-nav button').forEach(b => b.classList.remove('active'));
        const btn = document.getElementById(`side-btn-${targetSection}`);
        if(btn) btn.classList.add('active');
        
        document.querySelectorAll('.side-tab-btn').forEach(b => {
            if(b.getAttribute('data-side') === targetSection) b.classList.add('active');
            else b.classList.remove('active');
        });
        
        document.querySelectorAll('.side-section').forEach(s => {
            if(s.id === `side-${targetSection}`) s.classList.add('active');
            else s.classList.remove('active');
        });
        
        const titles = {
            'notes': 'Notas Orion',
            'calc': 'Calculadora',
            'ai': 'Gemini AI',
            'whatsapp': 'WhatsApp Web',
            'discord': 'Discord',
            'spotify': 'Spotify'
        };
        const titleEl = document.getElementById('side-panel-title');
        if(titleEl) titleEl.textContent = titles[targetSection] || 'Panel Lateral';

        // Hide internal tabs when viewing an external integration like WhatsApp/Discord to maximize space
        const tabsEl = document.querySelector('.side-panel-tabs');
        if(tabsEl) {
            if(['notes', 'calc', 'ai'].includes(targetSection)) {
                tabsEl.style.display = 'flex';
            } else {
                tabsEl.style.display = 'none';
            }
        }

        // Lazy Load Webview: use setAttribute to force Electron navigation 
        const webview = document.querySelector(`#side-${targetSection} webview`);
        if (webview && webview.hasAttribute('data-src')) {
            const currentSrc = webview.getAttribute('src');
            if (!currentSrc || currentSrc === 'about:blank') {
                webview.setAttribute('src', webview.getAttribute('data-src'));
            }
        }
    }
};

// Sidebar Buttons
document.getElementById('side-btn-notes').addEventListener('click', () => toggleSidePanel('notes'));
document.getElementById('side-btn-calc').addEventListener('click', () => toggleSidePanel('calc'));
document.getElementById('side-btn-ai') && document.getElementById('side-btn-ai').addEventListener('click', () => toggleSidePanel('ai'));
document.getElementById('side-btn-whatsapp') && document.getElementById('side-btn-whatsapp').addEventListener('click', () => toggleSidePanel('whatsapp'));
document.getElementById('side-btn-discord') && document.getElementById('side-btn-discord').addEventListener('click', () => toggleSidePanel('discord'));
document.getElementById('side-btn-spotify') && document.getElementById('side-btn-spotify').addEventListener('click', () => toggleSidePanel('spotify'));
document.getElementById('side-btn-history').addEventListener('click', () => {
    createTab(new URL('history.html', window.location.href).href);
});
document.getElementById('side-btn-tasks').addEventListener('click', () => {
    createTab(new URL('tasks.html', window.location.href).href);
});
document.getElementById('side-btn-settings').addEventListener('click', () => {
    const settingsUrl = new URL('settings.html', window.location.href).href;
    createTab(settingsUrl);
});

document.querySelectorAll('.side-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-side');
        toggleSidePanel(target);
    });
});

// Notes Persistence
notesArea.addEventListener('input', () => {
    if(window.electronAPI) window.electronAPI.saveNote(notesArea.value);
});

// Calculator Functions
window.appendCalc = (val) => {
    if (calcDisplay.value === '0') calcDisplay.value = val;
    else calcDisplay.value += val;
};
window.clearCalc = () => calcDisplay.value = '0';
window.calcResult = () => {
    try {
        calcDisplay.value = eval(calcDisplay.value);
    } catch(e) {
        calcDisplay.value = 'Error';
    }
};

// Session Saving
function autoSaveSession() {
    if(!window.electronAPI || window.IS_INCOGNITO) return;
    const urls = tabs.map(t => t.webview.src).filter(url => url && !url.includes('about:blank') && !url.includes('incognito.html'));
    window.electronAPI.saveSession(urls);
}

// Initial DB inserts & Settings Load
(async () => {
    if(!window.electronAPI) {
        createTab(); // Absolute fallback
        return;
    }
    
    try {
        // Populate default shortcuts only if empty
        let sc = await window.electronAPI.getShortcuts();
        if(sc && sc.length === 0) {
            await window.electronAPI.addShortcut({url: 'https://youtube.com', title: 'YouTube', icon: 'logo-youtube'});
            await window.electronAPI.addShortcut({url: 'https://twitter.com', title: 'Twitter', icon: 'logo-twitter'});
            await window.electronAPI.addShortcut({url: 'https://github.com', title: 'GitHub', icon: 'logo-github'});
        }
        loadShortcuts();

        // Load Background & Theme concurrently
        const [theme, bg, se, zm, savedNote, session, startup_behavior, perf_mem, perf_batt] = await Promise.all([
            window.electronAPI.getSetting('orion_theme'),
            window.electronAPI.getSetting('orion_bg'),
            window.electronAPI.getSetting('search_engine'),
            window.electronAPI.getSetting('orion_zoom'),
            window.electronAPI.getNote(),
            window.electronAPI.getSession(),
            window.electronAPI.getSetting('startup_behavior'),
            window.electronAPI.getSetting('perf_memory_saver'),
            window.electronAPI.getSetting('perf_battery_saver')
        ]);

        if (theme) applyTheme(theme);
        if (bg) {
            const bgInput = document.getElementById('bg-url-input');
            if(bgInput) bgInput.value = bg;
            const hPage = document.getElementById('home-page');
            const vid = document.getElementById('live-wallpaper');
            if((bg.endsWith('.mp4') || bg.endsWith('.webm')) && !window.IS_INCOGNITO) {
                if(vid) { vid.src = bg; vid.style.display = 'block'; }
                if(hPage) hPage.style.background = 'transparent';
            } else {
                if(vid) { vid.style.display = 'none'; vid.src = ''; }
                if(hPage) hPage.style.background = `url('${bg}') center/cover no-repeat`;
            }
        }
        if (se && engineIcons[se]) {
            document.getElementById('current-se-icon').src = engineIcons[se];
        }
        if (zm) {
            currentZoomFactor = parseFloat(zm);
            document.body.style.zoom = currentZoomFactor;
        }
        if (savedNote) notesArea.value = savedNote;

        // Apply Performance Settings globally
        if(perf_batt === 'true') window.PERF_BATT_SAVER = true;
        if(perf_mem === 'true') window.PERF_MEM_SAVER = true;

        // Session Restore
        if (!window.IS_INCOGNITO && startup_behavior === 'restore' && session && session.length > 0) {
            session.forEach(s => createTab(s.url));
        } else {
            createTab();
        }

        await refreshBookmarksCache();
    } catch (e) {
        console.error("Initialization error:", e);
        createTab(); // Emergency fallback
    }
})();
});
