document.addEventListener('DOMContentLoaded', async () => {
    const listEl = document.getElementById('history-list');

    async function loadHistory() {
        if (!window.electronAPI) {
            listEl.innerHTML = '<div class="empty-state">Error: API de Electron no disponible.</div>';
            return;
        }

        const historyData = await window.electronAPI.getHistory(100) || [];
        listEl.innerHTML = '';

        if (historyData.length === 0) {
            listEl.innerHTML = '<div class="empty-state">No hay historial guardado.</div>';
            return;
        }

        historyData.forEach(item => {
            const div = document.createElement('div');
            div.className = 'list-item';
            div.innerHTML = `
                <div class="item-info" title="${item.url}">
                    <div class="item-title">${item.title || item.url}</div>
                    <div class="item-url">${item.url}</div>
                </div>
                <div class="item-meta">${new Date(item.timestamp).toLocaleString()}</div>
            `;
            
            // Allow opening the URL in current or new tab (For now it opens in current if possible, otherwise it just redirects)
            div.querySelector('.item-info').addEventListener('click', () => {
                if (window.electronAPI && window.electronAPI.sendToHost) {
                    window.electronAPI.sendToHost('navigate-tab', item.url);
                } else {
                    window.location.href = item.url;
                }
            });

            listEl.appendChild(div);
        });
    }

    document.getElementById('btn-clear').addEventListener('click', async () => {
        if(window.electronAPI) {
            await window.electronAPI.clearHistory();
            loadHistory();
        }
    });

    loadHistory();
});
