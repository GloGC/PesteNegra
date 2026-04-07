/* ============================================
   App.js — Navegación entre pestañas
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');

    let minardInitialized = false;
    let snowInitialized = false;

    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.dataset.tab;

            // Update buttons
            tabButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Update panels
            tabPanels.forEach(panel => panel.classList.remove('active'));
            document.getElementById(`tab-${targetTab}`).classList.add('active');

            // Lazy-init charts on first visit
            if (targetTab === 'minard' && !minardInitialized) {
                minardInitialized = true;
                if (typeof initMinardChart === 'function') {
                    initMinardChart();
                }
            }

            if (targetTab === 'snow' && !snowInitialized) {
                snowInitialized = true;
                if (typeof initSnowMap === 'function') {
                    initSnowMap();
                }
            }
        });
    });
});
