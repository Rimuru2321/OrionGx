document.addEventListener('DOMContentLoaded', () => {
    const listEl = document.getElementById('downloads-list');
    const activeDownloads = {};

    function updateEmptyState() {
        if (listEl.children.length > 0 && !listEl.querySelector('.empty-state')) return;
        if (Object.keys(activeDownloads).length > 0) {
            const emptyState = listEl.querySelector('.empty-state');
            if (emptyState) emptyState.remove();
        } else {
            if (!listEl.querySelector('.empty-state')) {
                listEl.innerHTML = '<div class="empty-state">No hay descargas activas en la sesión actual.</div>';
            }
        }
    }

    if (window.electronAPI) {
        window.electronAPI.onDownloadStarted((data) => {
            updateEmptyState();
            
            const rootItem = document.createElement('div');
            rootItem.className = 'list-item';
            rootItem.id = `dl-${data.filename}`;
            rootItem.innerHTML = `
                <div class="item-info">
                    <div class="item-title">${data.filename}</div>
                    <div class="item-url">Descargando... <span class="dl-perc">0%</span></div>
                    <div class="download-progress-bar"><div class="download-progress-fill"></div></div>
                </div>
            `;
            listEl.prepend(rootItem);
            activeDownloads[data.filename] = rootItem;
            updateEmptyState();
        });

        window.electronAPI.onDownloadProgress((data) => {
            const item = activeDownloads[data.filename];
            if (item) {
                let percent = 0;
                if (data.totalBytes > 0) {
                    percent = Math.floor((data.receivedBytes / data.totalBytes) * 100);
                }
                item.querySelector('.dl-perc').textContent = `${percent}%`;
                item.querySelector('.download-progress-fill').style.width = `${percent}%`;
            }
        });

        window.electronAPI.onDownloadDone((data) => {
            const item = activeDownloads[data.filename];
            if (item) {
                item.querySelector('.item-url').innerHTML = data.state === 'completed' ? 
                    '<span style="color: var(--success)">Completado</span>' : 
                    '<span style="color: var(--danger)">Cancelado / Error</span>';
                
                item.querySelector('.download-progress-fill').style.width = '100%';
                item.querySelector('.download-progress-fill').style.background = data.state === 'completed' ? 'var(--success)' : 'var(--danger)';
            }
        });
    }
});
