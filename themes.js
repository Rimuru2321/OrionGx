document.addEventListener('DOMContentLoaded', async () => {
    
    // Load current
    if (window.electronAPI) {
        const bg = await window.electronAPI.getSetting('orion_bg');
        if (bg) document.getElementById('bg-url-input').value = bg;
    }

    document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const theme = e.target.getAttribute('data-theme');
            if(window.electronAPI) {
                await window.electronAPI.setSetting({key: 'orion_theme', value: theme});
            }
        });
    });

    document.getElementById('save-bg-btn').addEventListener('click', async () => {
        const url = document.getElementById('bg-url-input').value.trim();
        if (url && window.electronAPI) {
            await window.electronAPI.setSetting({key: 'orion_bg', value: url});
            alert('Fondo aplicado a las paginas de Inicio Nuevas.');
        }
    });

    document.getElementById('bg-file-btn').addEventListener('click', async () => {
        if(window.electronAPI) {
            const filePath = await window.electronAPI.chooseImage();
            if (filePath) {
                document.getElementById('bg-url-input').value = filePath;
                await window.electronAPI.setSetting({key: 'orion_bg', value: filePath});
                alert('Fondo aplicado localmente a las paginas de Inicio Nuevas.');
            }
        }
    });

    document.getElementById('clear-bg-btn').addEventListener('click', async () => {
        document.getElementById('bg-url-input').value = '';
        if(window.electronAPI) {
            await window.electronAPI.setSetting({key: 'orion_bg', value: ''});
            alert('Fondo restaurado a constelaciones oscuras por defecto.');
        }
    });
});
