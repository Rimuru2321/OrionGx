document.addEventListener('DOMContentLoaded', async () => {
    const listEl = document.getElementById('bookmarks-list');

    async function loadBookmarks() {
        if (!window.electronAPI) {
            listEl.innerHTML = '<div class="empty-state">Error: API de Electron no disponible.</div>';
            return;
        }

        const bms = await window.electronAPI.getBookmarks() || [];
        listEl.innerHTML = '';

        if (bms.length === 0) {
            listEl.innerHTML = '<div class="empty-state">No hay favoritos guardados. Presiona la estrella en la barra de direcciones para guardar.</div>';
            return;
        }

        bms.forEach(item => {
            const div = document.createElement('div');
            div.className = 'list-item';
            div.innerHTML = `
                <div class="item-info" title="${item.url}">
                    <div class="item-title">${item.title || item.url}</div>
                    <div class="item-url">${item.url}</div>
                </div>
                <button class="btn btn-danger remove-btn">Eliminar</button>
            `;
            div.querySelector('.item-info').addEventListener('click', () => {
                if (window.electronAPI && window.electronAPI.sendToHost) {
                    window.electronAPI.sendToHost('navigate-tab', item.url);
                } else {
                    window.location.href = item.url;
                }
            });

            div.querySelector('.remove-btn').addEventListener('click', async (e) => {
                e.stopPropagation();
                await window.electronAPI.removeBookmark(item.url);
                loadBookmarks(); // refresh
            });

            listEl.appendChild(div);
        });
    }

    loadBookmarks();
});
