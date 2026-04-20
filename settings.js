// settings.js - Logic for settings.html

// Navigation Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        // Remove active class
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.settings-section').forEach(s => s.classList.remove('active'));
        
        // Add active
        btn.classList.add('active');
        const target = btn.getAttribute('data-target');
        document.getElementById(target).classList.add('active');
    });
});

async function loadSettings() {
    if (!window.electronAPI) return;

    // Search Engine
    const se = await window.electronAPI.getSetting('search_engine');
    if (se) document.getElementById('sel-search-engine').value = se;

    // Download Path
    const askDl = await window.electronAPI.getSetting('ask_download_path');
    document.getElementById('chk-ask-download').checked = askDl === 'true';

    // Zoom Level
    const zm = await window.electronAPI.getSetting('orion_zoom');
    if (zm) document.getElementById('sel-zoom').value = zm;

    // Extensions
    const extDark = await window.electronAPI.getSetting('ext_dark_reader');
    document.getElementById('chk-dark-reader').checked = extDark === 'true';

    const extPriv = await window.electronAPI.getSetting('ext_privacy_shield');
    document.getElementById('chk-privacy-shield').checked = extPriv !== 'false'; // Default true
}

// Bind Inputs to Save
document.getElementById('sel-search-engine').addEventListener('change', async (e) => {
    if(window.electronAPI) {
        await window.electronAPI.setSetting({ key: 'search_engine', value: e.target.value });
    }
});

document.getElementById('sel-zoom').addEventListener('change', async (e) => {
    if(window.electronAPI) {
        await window.electronAPI.setSetting({ key: 'orion_zoom', value: e.target.value });
    }
});

document.getElementById('chk-ask-download').addEventListener('change', async (e) => {
    if(window.electronAPI) {
        await window.electronAPI.setSetting({ key: 'ask_download_path', value: e.target.checked.toString() });
    }
});

document.getElementById('chk-dark-reader').addEventListener('change', async (e) => {
    if(window.electronAPI) {
        await window.electronAPI.setSetting({ key: 'ext_dark_reader', value: e.target.checked.toString() });
    }
});

document.getElementById('chk-privacy-shield').addEventListener('change', async (e) => {
    if(window.electronAPI) {
        await window.electronAPI.setSetting({ key: 'ext_privacy_shield', value: e.target.checked.toString() });
    }
});

document.getElementById('btn-clear-history').addEventListener('click', async () => {
    if(window.electronAPI) {
        await window.electronAPI.clearHistory();
        alert('Historial de navegación borrado de la máquina temporal.');
    }
});

document.getElementById('btn-clear-cache').addEventListener('click', async () => {
    if(window.electronAPI && window.electronAPI.clearCache) {
        await window.electronAPI.clearCache();
        alert('Caché y datos internos del navegador limpiados con éxito.');
    }
});

document.getElementById('btn-relaunch').addEventListener('click', () => {
    if(window.electronAPI && window.electronAPI.relaunchApp) {
        window.electronAPI.relaunchApp();
    }
});

// Load on start
loadSettings();

// Load Premium Settings
async function loadPremium() {
    if (!window.electronAPI) return;

    // Performance
    const perfMem = await window.electronAPI.getSetting('perf_memory_saver');
    document.getElementById('chk-perf-mem').checked = perfMem === 'true';

    const perfBatt = await window.electronAPI.getSetting('perf_battery_saver');
    document.getElementById('chk-perf-batt').checked = perfBatt === 'true';

    // Startup
    const startup = await window.electronAPI.getSetting('startup_behavior');
    if (startup) document.getElementById('sel-startup').value = startup;

    // Load Vault
    renderVault();
}

async function renderVault() {
    const list = document.getElementById('passwords-list');
    list.innerHTML = '';
    const passwords = await window.electronAPI.getPasswords();
    if(passwords && passwords.length > 0) {
        passwords.forEach(p => {
            const div = document.createElement('div');
            div.style = 'display:flex; justify-content:space-between; align-items:center; background:#121212; padding:10px; border-radius:4px;';
            div.innerHTML = `
                <div style="display:flex; flex-direction:column; width:30%;">
                    <strong style="color:var(--accent);">${p.site}</strong>
                    <span style="font-size:0.8rem; color:#888;">${p.username}</span>
                </div>
                <div style="flex:1; display:flex; align-items:center; gap:10px;">
                    <div style="background:#000; padding:4px 8px; border-radius:3px; letter-spacing:2px; flex:1; text-align:center;">********</div>
                    <button class="btn show-btn" data-id="${p.id}" style="background:#40444b; padding:4px 8px; font-size:0.75rem;">Ver</button>
                    <button class="btn btn-danger del-btn" data-id="${p.id}" style="padding:4px 8px; font-size:0.75rem;">X</button>
                </div>
            `;
            list.appendChild(div);
        });

        // Bind Vault Actions
        document.querySelectorAll('.show-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = e.target.getAttribute('data-id');
                const decrypted = await window.electronAPI.decryptPassword(id);
                if(decrypted) {
                    alert(`La contraseña descifrada de manera segura es:\n\n${decrypted}`);
                    // Opcionalmente copiar al portapapeles
                    navigator.clipboard.writeText(decrypted);
                } else {
                    alert('Error descifrando.');
                }
            });
        });

        document.querySelectorAll('.del-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                if(confirm("¿Eliminar de la bóveda?")) {
                    await window.electronAPI.removePassword(e.target.getAttribute('data-id'));
                    renderVault();
                }
            });
        });
    } else {
        list.innerHTML = '<div style="color:#888; font-size:0.9rem; text-align:center; padding:10px;">Bóveda vacía</div>';
    }
}

// Binds
document.getElementById('chk-perf-mem').addEventListener('change', async (e) => {
    if(window.electronAPI) await window.electronAPI.setSetting({ key: 'perf_memory_saver', value: e.target.checked.toString() });
});

document.getElementById('chk-perf-batt').addEventListener('change', async (e) => {
    if(window.electronAPI) await window.electronAPI.setSetting({ key: 'perf_battery_saver', value: e.target.checked.toString() });
});

document.getElementById('sel-startup').addEventListener('change', async (e) => {
    if(window.electronAPI) await window.electronAPI.setSetting({ key: 'startup_behavior', value: e.target.value });
});

document.getElementById('btn-add-pass').addEventListener('click', async () => {
    const site = document.getElementById('vault-site').value.trim();
    const user = document.getElementById('vault-user').value.trim();
    const pass = document.getElementById('vault-pass').value.trim();
    if(!site || !user || !pass) return alert('Completa todos los campos');
    
    await window.electronAPI.savePassword({ site, username: user, password: pass });
    
    document.getElementById('vault-site').value = '';
    document.getElementById('vault-user').value = '';
    document.getElementById('vault-pass').value = '';
    renderVault();
});

document.getElementById('btn-load-ext').addEventListener('click', async () => {
    const res = await window.electronAPI.chooseExtension();
    if(res && res.success) {
        alert('Extensión cargada exitosamente: ' + res.path + '\n\nReinicia el navegador para activarla.');
    } else if(res && res.error) {
        alert('Error: ' + res.error);
    }
});

loadPremium();
