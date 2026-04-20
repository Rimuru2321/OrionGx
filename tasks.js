document.addEventListener('DOMContentLoaded', () => {
    
    const refreshTasksList = async () => {
        if(!window.electronAPI) return;
        const metrics = await window.electronAPI.getAppMetrics();
        const tbody = document.getElementById('tasks-table-body');
        tbody.innerHTML = '';

        metrics.forEach(m => {
            const tr = document.createElement('tr');
            const ramMB = (m.memory.workingSetSize / 1024).toFixed(1) + ' MB';
            const cpuP = m.cpu.percentCPUUsage.toFixed(1) + '%';
            
            let typeStr = m.type;
            if (m.type === 'Browser') typeStr = 'Núcleo del Navegador';
            else if (m.type === 'Tab') typeStr = 'Pestaña (Web Content)';
            else if (m.type === 'Utility') typeStr = 'Servicio Auxiliar';
            else if (m.type === 'GPU') typeStr = 'Proceso Gráfico (GPU)';

            tr.innerHTML = `
                <td>${m.pid}</td>
                <td>${typeStr}</td>
                <td>${ramMB}</td>
                <td>${cpuP}</td>
            `;
            tbody.appendChild(tr);
        });
    };

    // Refresh every 2 seconds
    refreshTasksList();
    setInterval(refreshTasksList, 2000);
});
