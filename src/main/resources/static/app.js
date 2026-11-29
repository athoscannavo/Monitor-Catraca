/**
 * Monitor Catraca - Frontend Application
 * Vanilla JS ES6+ | No external dependencies
 */

// ========================================
// Configuration & Constants
// ========================================

const CONFIG = {
    API_BASE: '/api/onibus',
    POLL_INTERVAL: 5000, // 5 seconds
    MAX_QUANTITY: 15,
    TOAST_DURATION: 4000,
    SELECTORS: {
        fleetGrid: '#fleetGrid',
        emptyState: '#emptyState',
        totalPassengers: '#totalPassengers',
        activeBuses: '#activeBuses',
        overcrowdedCount: '#overcrowdedCount',
        fleetCount: '#fleetCount',
        lastSync: '#lastSync',
        liveIndicator: '#liveIndicator',
        toastContainer: '#toastContainer'
    }
};

// ========================================
// State Management
// ========================================

const state = {
    buses: [],
    pollingTimer: null,
    isPolling: false,
    lastFetchTime: null,
    toastId: 0
};

// ========================================
// DOM Elements Cache
// ========================================

const elements = {};

// ========================================
// Utility Functions
// ========================================

/**
 * Format relative time from ISO timestamp
 */
function formatRelativeTime(isoString) {
    if (!isoString) return '—';
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);

    if (diffSec < 5) return 'agora mesmo';
    if (diffSec < 60) return `há ${diffSec}s`;
    if (diffSec < 3600) return `há ${Math.floor(diffSec / 60)}min`;
    if (diffSec < 86400) return `há ${Math.floor(diffSec / 3600)}h`;
    return date.toLocaleDateString('pt-BR');
}

/**
 * Calculate occupancy percentage based on capacidadeMaxima
 */
function calculateOccupancy(passageiros, capacidade) {
    if (!capacidade || capacidade === 0) return 0;
    return Math.round((passageiros / capacidade) * 100);
}

/**
 * Determine occupancy status class
 */
function getOccupancyStatus(percent) {
    if (percent <= 60) return 'normal';
    if (percent <= 100) return 'high';
    return 'overcrowded';
}

/**
 * Format number with thousand separators (pt-BR)
 */
function formatNumber(num) {
    return new Intl.NumberFormat('pt-BR').format(num);
}

/**
 * Generate unique toast ID
 */
function generateToastId() {
    return `toast-${++state.toastId}-${Date.now()}`;
}

// ========================================
// API Functions
// ========================================

/**
 * Fetch all buses from API
 */
async function fetchBuses() {
    try {
        const response = await fetch(CONFIG.API_BASE, {
            headers: { 'Accept': 'application/json' },
            cache: 'no-cache'
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error('[Monitor] Erro ao buscar frota:', error);
        throw error;
    }
}

/**
 * POST request for embarque/desembarque
 */
async function postAction(busId, action, quantidade) {
    const url = `${CONFIG.API_BASE}/${busId}/${action}?quantidade=${quantidade}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(errorText || `HTTP ${response.status}`);
    }

    return response.json();
}

// ========================================
// Render Functions
// ========================================

/**
 * Render a single bus card
 */
function renderBusCard(bus) {
    const percent = calculateOccupancy(bus.passageirosAtuais, bus.capacidadeMaxima);
    const status = getOccupancyStatus(percent);
    const isOvercrowded = bus.passageirosAtuais > bus.capacidadeMaxima;
    const relativeTime = formatRelativeTime(bus.ultimaAtualizacao);

    // Progress bar width capped at 100% visually
    const progressWidth = Math.min(percent, 100);

    return `
        <article class="bus-card ${isOvercrowded ? 'overcrowded' : ''}" data-bus-id="${bus.id}" role="listitem">
            <header class="card-header">
                <span class="card-prefix">${bus.prefixo}</span>
                <span class="card-line">${escapeHtml(bus.linha)}</span>
            </header>

            <div class="card-occupancy">
                <div class="occupancy-main">
                    <div class="occupancy-numbers">
                        <span class="occupancy-current">${bus.passageirosAtuais}</span>
                        <span class="occupancy-separator">/</span>
                        <span class="occupancy-max">${bus.capacidadeMaxima}</span>
                        <span class="occupancy-unit">passageiros</span>
                    </div>
                    <span class="occupancy-percent ${status}">${percent}%</span>
                </div>

                <div class="progress-track" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="200" aria-label="Ocupação do ônibus ${bus.prefixo}">
                    <div class="progress-bar ${status}" style="width: ${progressWidth}%"></div>
                </div>

                ${isOvercrowded ? '<span class="overcrowded-badge" aria-label="Superlotado">⚠ SUPERLOTADO</span>' : ''}
            </div>

            <div class="card-timestamp">
                <span class="timestamp-label">Última atualização</span>
                <time class="timestamp-value" datetime="${bus.ultimaAtualizacao}">${relativeTime}</time>
            </div>

            <div class="card-controls">
                <div class="controls-row">
                    <div class="controls-input-group">
                        <label for="qty-${bus.id}">Qtd</label>
                        <input
                            type="number"
                            id="qty-${bus.id}"
                            class="controls-input"
                            min="0"
                            max="${CONFIG.MAX_QUANTITY}"
                            value="1"
                            aria-label="Quantidade de passageiros"
                        >
                    </div>
                    <button
                        class="btn btn-primary btn-embarque"
                        data-bus-id="${bus.id}"
                        aria-label="Registrar embarque no ônibus ${bus.prefixo}"
                    >
                        <span class="btn-icon" aria-hidden="true">+</span> Embarcar
                    </button>
                    <button
                        class="btn btn-danger btn-desembarque"
                        data-bus-id="${bus.id}"
                        aria-label="Registrar desembarque no ônibus ${bus.prefixo}"
                    >
                        <span class="btn-icon" aria-hidden="true">-</span> Desembarcar
                    </button>
                </div>
            </div>
        </article>
    `;
}

/**
 * Render all buses to the grid
 */
function renderFleetGrid(buses) {
    const grid = elements.fleetGrid;
    const emptyState = elements.emptyState;

    if (!buses || buses.length === 0) {
        grid.innerHTML = '';
        emptyState.hidden = false;
        return;
    }

    emptyState.hidden = true;
    grid.innerHTML = buses.map(renderBusCard).join('');

    // Attach event listeners to new buttons
    attachCardEventListeners();
}

/**
 * Render summary stats cards
 */
function renderSummaryStats(buses) {
    const totalPassengers = buses.reduce((sum, bus) => sum + (bus.passageirosAtuais || 0), 0);
    const activeBuses = buses.length;
    const overcrowded = buses.filter(bus => bus.passageirosAtuais > bus.capacidadeMaxima).length;

    elements.totalPassengers.textContent = formatNumber(totalPassengers);
    elements.activeBuses.textContent = formatNumber(activeBuses);
    elements.overcrowdedCount.textContent = formatNumber(overcrowded);
    elements.fleetCount.textContent = `${activeBuses} ônibus`;
}

/**
 * Update live indicator and sync time
 */
function updateLiveIndicator() {
    const now = new Date();
    state.lastFetchTime = now;
    const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    elements.lastSync.textContent = `Última sincronização: ${timeStr}`;

    // Ensure live indicator shows active
    elements.liveIndicator.classList.add('active');
    elements.liveIndicator.querySelector('.live-text').textContent = 'AO VIVO';
    elements.liveIndicator.querySelector('.live-dot').style.background = 'var(--color-neon-green)';
}

/**
 * Show connection error state
 */
function showConnectionError() {
    elements.liveIndicator.classList.remove('active');
    elements.liveIndicator.querySelector('.live-text').textContent = 'DESCONECTADO';
    elements.liveIndicator.querySelector('.live-dot').style.background = '#ff4757';
}

// ========================================
// Toast Notifications
// ========================================

/**
 * Show toast notification
 */
function showToast(type, title, message) {
    const container = elements.toastContainer;
    const id = generateToastId();

    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    const toast = document.createElement('div');
    toast.id = id;
    toast.className = `toast toast-${type}`;
    toast.role = 'alert';
    toast.ariaLive = type === 'error' ? 'assertive' : 'polite';
    toast.innerHTML = `
        <span class="toast-icon" aria-hidden="true">${icons[type]}</span>
        <div class="toast-content">
            <span class="toast-title">${escapeHtml(title)}</span>
            <span class="toast-message">${escapeHtml(message)}</span>
        </div>
        <button class="toast-close" aria-label="Fechar notificação">✕</button>
    `;

    toast.querySelector('.toast-close').addEventListener('click', () => removeToast(id));
    container.appendChild(toast);

    // Auto-remove
    setTimeout(() => removeToast(id), CONFIG.TOAST_DURATION);
}

/**
 * Remove toast by ID
 */
function removeToast(id) {
    const toast = document.getElementById(id);
    if (toast) {
        toast.classList.add('removing');
        toast.addEventListener('animationend', () => toast.remove());
    }
}

// ========================================
// Event Handlers
// ========================================

/**
 * Handle embarque button click
 */
async function handleEmbarque(event) {
    const button = event.currentTarget;
    const busId = button.dataset.busId;
    const input = document.getElementById(`qty-${busId}`);
    const quantidade = parseInt(input.value, 10) || 1;

    if (quantidade < 0 || quantidade > CONFIG.MAX_QUANTITY) {
        showToast('warning', 'Quantidade inválida', `Use um valor entre 0 e ${CONFIG.MAX_QUANTITY}`);
        return;
    }

    button.disabled = true;
    button.textContent = 'Processando...';

    try {
        const updatedBus = await postAction(busId, 'embarque', quantidade);
        updateBusInState(updatedBus);
        renderSingleBusUpdate(updatedBus);
        showToast('success', 'Embarque registrado', `${quantidade} passageiro(s) embarcados no ônibus #${updatedBus.prefixo}`);
    } catch (error) {
        console.error('[Monitor] Erro no embarque:', error);
        showToast('error', 'Erro no embarque', error.message || 'Não foi possível registrar o embarque');
    } finally {
        button.disabled = false;
        button.innerHTML = '<span class="btn-icon" aria-hidden="true">+</span> Embarcar';
    }
}

/**
 * Handle desembarque button click
 */
async function handleDesembarque(event) {
    const button = event.currentTarget;
    const busId = button.dataset.busId;
    const input = document.getElementById(`qty-${busId}`);
    const quantidade = parseInt(input.value, 10) || 1;

    if (quantidade < 0 || quantidade > CONFIG.MAX_QUANTITY) {
        showToast('warning', 'Quantidade inválida', `Use um valor entre 0 e ${CONFIG.MAX_QUANTITY}`);
        return;
    }

    button.disabled = true;
    button.textContent = 'Processando...';

    try {
        const updatedBus = await postAction(busId, 'desembarque', quantidade);
        updateBusInState(updatedBus);
        renderSingleBusUpdate(updatedBus);
        showToast('success', 'Desembarque registrado', `${quantidade} passageiro(s) desembarcaram do ônibus #${updatedBus.prefixo}`);
    } catch (error) {
        console.error('[Monitor] Erro no desembarque:', error);
        showToast('error', 'Erro no desembarque', error.message || 'Não foi possível registrar o desembarque');
    } finally {
        button.disabled = false;
        button.innerHTML = '<span class="btn-icon" aria-hidden="true">-</span> Desembarcar';
    }
}

/**
 * Attach event listeners to card buttons
 */
function attachCardEventListeners() {
    document.querySelectorAll('.btn-embarque').forEach(btn => {
        btn.replaceWith(btn.cloneNode(true)); // Remove old listeners
    });
    document.querySelectorAll('.btn-desembarque').forEach(btn => {
        btn.replaceWith(btn.cloneNode(true));
    });

    document.querySelectorAll('.btn-embarque').forEach(btn => {
        btn.addEventListener('click', handleEmbarque);
    });
    document.querySelectorAll('.btn-desembarque').forEach(btn => {
        btn.addEventListener('click', handleDesembarque);
    });
}

/**
 * Update a single bus card in DOM without full re-render
 */
function renderSingleBusUpdate(bus) {
    const card = document.querySelector(`.bus-card[data-bus-id="${bus.id}"]`);
    if (!card) return;

    const percent = calculateOccupancy(bus.passageirosAtuais, bus.capacidadeMaxima);
    const status = getOccupancyStatus(percent);
    const isOvercrowded = bus.passageirosAtuais > bus.capacidadeMaxima;
    const relativeTime = formatRelativeTime(bus.ultimaAtualizacao);
    const progressWidth = Math.min(percent, 100);

    // Update occupancy numbers
    card.querySelector('.occupancy-current').textContent = bus.passageirosAtuais;
    card.querySelector('.occupancy-max').textContent = bus.capacidadeMaxima;

    // Update percentage badge
    const percentEl = card.querySelector('.occupancy-percent');
    percentEl.textContent = `${percent}%`;
    percentEl.className = `occupancy-percent ${status}`;

    // Update progress bar
    const progressBar = card.querySelector('.progress-bar');
    progressBar.style.width = `${progressWidth}%`;
    progressBar.className = `progress-bar ${status}`;

    // Update overcrowded badge
    const existingBadge = card.querySelector('.overcrowded-badge');
    if (isOvercrowded && !existingBadge) {
        const badge = document.createElement('span');
        badge.className = 'overcrowded-badge';
        badge.setAttribute('aria-label', 'Superlotado');
        badge.textContent = '⚠ SUPERLOTADO';
        card.querySelector('.card-occupancy').appendChild(badge);
        card.classList.add('overcrowded');
    } else if (!isOvercrowded && existingBadge) {
        existingBadge.remove();
        card.classList.remove('overcrowded');
    }

    // Update timestamp
    card.querySelector('.timestamp-value').textContent = relativeTime;
    card.querySelector('.timestamp-value').dateTime = bus.ultimaAtualizacao;

    // Update progressbar aria
    card.querySelector('.progress-track').setAttribute('aria-valuenow', percent);
}

/**
 * Update bus in local state array
 */
function updateBusInState(updatedBus) {
    const index = state.buses.findIndex(b => b.id === updatedBus.id);
    if (index !== -1) {
        state.buses[index] = updatedBus;
    }
    // Update summary stats
    renderSummaryStats(state.buses);
}

// ========================================
// Polling Logic
// ========================================

/**
 * Single polling cycle
 */
async function pollOnce() {
    try {
        const buses = await fetchBuses();
        state.buses = buses;
        renderFleetGrid(buses);
        renderSummaryStats(buses);
        updateLiveIndicator();
    } catch (error) {
        console.error('[Monitor] Falha no polling:', error);
        showConnectionError();
        showToast('error', 'Erro de conexão', 'Não foi possível sincronizar com a API. Tentando novamente em 5s...');
    }
}

/**
 * Start polling loop
 */
function startPolling() {
    if (state.isPolling) return;
    state.isPolling = true;

    // Immediate first fetch
    pollOnce();

    // Schedule recurring
    state.pollingTimer = setInterval(pollOnce, CONFIG.POLL_INTERVAL);
    console.log('[Monitor] Polling iniciado (intervalo: 5s)');
}

/**
 * Stop polling loop
 */
function stopPolling() {
    if (state.pollingTimer) {
        clearInterval(state.pollingTimer);
        state.pollingTimer = null;
    }
    state.isPolling = false;
    console.log('[Monitor] Polling parado');
}

// ========================================
// Initialization
// ========================================

/**
 * Cache DOM elements
 */
function cacheElements() {
    Object.entries(CONFIG.SELECTORS).forEach(([key, selector]) => {
        elements[key] = document.querySelector(selector);
        if (!elements[key]) {
            console.warn(`[Monitor] Elemento não encontrado: ${selector}`);
        }
    });
}

/**
 * Show skeleton loaders while first fetch
 */
function showSkeletons() {
    const grid = elements.fleetGrid;
    grid.innerHTML = Array(4).fill(0).map(() => `
        <article class="bus-card card-skeleton" aria-busy="true">
            <div class="skeleton-row">
                <div class="skeleton" style="height: 28px; width: 60%;"></div>
            </div>
            <div class="skeleton-row">
                <div class="skeleton" style="height: 8px; width: 100%;"></div>
            </div>
            <div class="skeleton-row">
                <div class="skeleton" style="height: 36px; width: 80px;"></div>
                <div class="skeleton" style="height: 36px; width: 80px;"></div>
            </div>
        </article>
    `).join('');
}

/**
 * Handle visibility change (pause when tab hidden)
 */
function handleVisibilityChange() {
    if (document.hidden) {
        stopPolling();
    } else {
        startPolling();
    }
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, '&')
        .replace(/</g, '<')
        .replace(/>/g, '>')
        .replace(/"/g, '"')
        .replace(/'/g, '&#039;');
}

/**
 * Main init function
 */
async function init() {
    console.log('[Monitor Catraca] Inicializando...');

    cacheElements();
    showSkeletons();
    startPolling();

    // Pause polling when tab is not visible
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Handle page unload
    window.addEventListener('beforeunload', stopPolling);

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // R key to force refresh
        if (e.key === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== 'INPUT') {
            e.preventDefault();
            pollOnce();
        }
    });

    console.log('[Monitor Catraca] Pronto!');
}

// ========================================
// Start Application
// ========================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Export for debugging (optional)
window.MonitorCatraca = {
    state,
    pollOnce,
    showToast,
    CONFIG
};