/**
 * Monitor Catraca - Frontend Application
 * Vanilla JS ES6+ | No external dependencies (except Leaflet for map - next sprint)
 * Compatível com API v2 (DTOs)
 */

// ========================================
// Configuration & Constants
// ========================================

const CONFIG = {
    API_BASE: '/api/onibus',
    EMPRESA_API_BASE: '/api/empresas',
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
    empresas: [],
    pollingTimer: null,
    isPolling: false,
    lastFetchTime: null,
    toastId: 0,
    currentView: 'fleet', // 'fleet' | 'reports'
    selectedBusId: null,
    reportType: 'danos' // 'danos' | 'passageiros-minuto' | 'alfabetico' | 'id' | 'paradas'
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

/**
 * Get status badge class
 */
function getStatusClass(status) {
    const classes = {
        'EM_OPERACAO': 'status-operando',
        'EM_REPARO': 'status-reparo',
        'AGUARDANDO_INICIO': 'status-aguardando',
        'PARADO': 'status-parado',
        'MANUTENCAO': 'status-manutencao'
    };
    return classes[status] || 'status-desconhecido';
}

/**
 * Get status display text
 */
function getStatusText(status) {
    const texts = {
        'EM_OPERACAO': 'Em Operação',
        'EM_REPARO': 'Em Reparo',
        'AGUARDANDO_INICIO': 'Aguardando Início',
        'PARADO': 'Parado',
        'MANUTENCAO': 'Manutenção'
    };
    return texts[status] || status;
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
 * Fetch empresas
 */
async function fetchEmpresas() {
    try {
        const response = await fetch(CONFIG.EMPRESA_API_BASE, {
            headers: { 'Accept': 'application/json' },
            cache: 'no-cache'
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error('[Monitor] Erro ao buscar empresas:', error);
        return [];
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

/**
 * Fetch ranking data
 */
async function fetchRanking(empresaId, tipo) {
    try {
        const response = await fetch(`${CONFIG.API_BASE}/empresa/${empresaId}/ranking/${tipo}`, {
            headers: { 'Accept': 'application/json' },
            cache: 'no-cache'
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error(`[Monitor] Erro ao buscar ranking ${tipo}:`, error);
        return [];
    }
}

/**
 * Fetch empresa counters
 */
async function fetchEmpresaCounters(empresaId) {
    try {
        const response = await fetch(`${CONFIG.API_BASE}/empresa/${empresaId}/contadores`, {
            headers: { 'Accept': 'application/json' },
            cache: 'no-cache'
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    } catch (error) {
        console.error('[Monitor] Erro ao buscar contadores:', error);
        return { ativos: 0, total: 0, limiteAtivos: 20, limiteTotal: 100 };
    }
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
    const statusClass = getStatusClass(bus.status);
    const statusText = getStatusText(bus.status);
    const progressWidth = Math.min(percent, 100);

    const paradaAtual = bus.paradaAtual ? bus.paradaAtual.nome : '—';
    const paradaOrdem = bus.paradaAtual ? bus.paradaAtual.ordem : '—';
    const totalParadas = bus.paradas ? bus.paradas.length : 15;

    return `
        <article class="bus-card ${isOvercrowded ? 'overcrowded' : ''} ${bus.status === 'EM_REPARO' ? 'em-reparo' : ''}" data-bus-id="${bus.id}" role="listitem">
            <header class="card-header">
                <span class="card-prefix">${bus.prefixo}</span>
                <span class="card-line">${escapeHtml(bus.linha)}</span>
            </header>

            <div class="card-status-row">
                <span class="status-badge ${statusClass}">${statusText}</span>
                ${bus.contadorDanosSuperlotacao > 0 ? `<span class="damage-badge">⚠ ${bus.contadorDanosSuperlotacao} dano(s)</span>` : ''}
            </div>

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

            <div class="card-stops">
                <div class="stop-info">
                    <span class="stop-label">Parada Atual:</span>
                    <span class="stop-value">${paradaAtual} (${paradaOrdem}/${totalParadas})</span>
                </div>
                <div class="stop-info">
                    <span class="stop-label">Média/min:</span>
                    <span class="stop-value">${bus.totalPassageirosMinuto ? bus.totalPassageirosMinuto.toFixed(1) : '0.0'}</span>
                </div>
                <div class="stop-info">
                    <span class="stop-label">Tempo op.:</span>
                    <span class="stop-value">${bus.minutosEmOperacao || 0} min</span>
                </div>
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
                            ${bus.status !== 'EM_OPERACAO' ? 'disabled' : ''}
                        >
                    </div>
                    <button
                        class="btn btn-primary btn-embarque"
                        data-bus-id="${bus.id}"
                        aria-label="Registrar embarque no ônibus ${bus.prefixo}"
                        ${bus.status !== 'EM_OPERACAO' ? 'disabled' : ''}
                    >
                        <span class="btn-icon" aria-hidden="true">+</span> Embarcar
                    </button>
                    <button
                        class="btn btn-danger btn-desembarque"
                        data-bus-id="${bus.id}"
                        aria-label="Registrar desembarque no ônibus ${bus.prefixo}"
                        ${bus.status !== 'EM_OPERACAO' ? 'disabled' : ''}
                    >
                        <span class="btn-icon" aria-hidden="true">-</span> Desembarcar
                    </button>
                    <button
                        class="btn btn-info btn-detalhes"
                        data-bus-id="${bus.id}"
                        aria-label="Ver detalhes do ônibus ${bus.prefixo}"
                    >
                        <span class="btn-icon" aria-hidden="true">📊</span>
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
    const activeBuses = buses.filter(b => b.status === 'EM_OPERACAO').length;
    const overcrowded = buses.filter(bus => bus.passageirosAtuais > bus.capacidadeMaxima).length;

    elements.totalPassengers.textContent = formatNumber(totalPassengers);
    elements.activeBuses.textContent = formatNumber(activeBuses);
    elements.overcrowdedCount.textContent = formatNumber(overcrowded);
    elements.fleetCount.textContent = `${buses.length} ônibus`;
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
// Reports/Rankings View
// ========================================

/**
 * Render reports section
 */
async function renderReportsView() {
    const main = document.querySelector('.main');
    if (!main) return;

    // Get first empresa for rankings
    const empresas = await fetchEmpresas();
    const empresaId = empresas.length > 0 ? empresas[0].id : null;

    if (!empresaId) {
        main.innerHTML = `
            <section class="reports-section">
                <div class="reports-header">
                    <button class="btn btn-back" id="backToFleet">
                        <span class="btn-icon" aria-hidden="true">←</span> Voltar à Frota
                    </button>
                    <h2>Relatórios & Rankings</h2>
                </div>
                <div class="empty-state">
                    <div class="empty-icon" aria-hidden="true">📊</div>
                    <p>Nenhuma empresa cadastrada.</p>
                </div>
            </section>
        `;
        document.getElementById('backToFleet').addEventListener('click', () => switchView('fleet'));
        return;
    }

    // Fetch counters
    const counters = await fetchEmpresaCounters(empresaId);

    // Fetch current ranking
    const rankingData = await fetchRanking(empresaId, state.reportType);

    main.innerHTML = `
        <section class="reports-section">
            <div class="reports-header">
                <button class="btn btn-back" id="backToFleet">
                    <span class="btn-icon" aria-hidden="true">←</span> Voltar à Frota
                </button>
                <h2>Relatórios & Rankings</h2>
            </div>

            <div class="reports-summary">
                <div class="summary-card">
                    <span class="summary-label">Ônibus Ativos</span>
                    <span class="summary-value">${counters.ativos}/${counters.limiteAtivos}</span>
                </div>
                <div class="summary-card">
                    <span class="summary-label">Total Registrados</span>
                    <span class="summary-value">${counters.total}/${counters.limiteTotal}</span>
                </div>
                <div class="summary-card">
                    <span class="summary-label">Capacidade do Programa</span>
                    <span class="summary-value">${counters.total}/200</span>
                </div>
            </div>

            <div class="reports-tabs" role="tablist">
                <button class="tab-btn ${state.reportType === 'danos' ? 'active' : ''}" data-tab="danos" role="tab">🔴 Por Danos</button>
                <button class="tab-btn ${state.reportType === 'passageiros-minuto' ? 'active' : ''}" data-tab="passageiros-minuto" role="tab">📈 Passageiros/Min</button>
                <button class="tab-btn ${state.reportType === 'alfabetico' ? 'active' : ''}" data-tab="alfabetico" role="tab">🔤 Alfabético</button>
                <button class="tab-btn ${state.reportType === 'id' ? 'active' : ''}" data-tab="id" role="tab">🔢 Por ID</button>
                <button class="tab-btn ${state.reportType === 'paradas' ? 'active' : ''}" data-tab="paradas" role="tab">🚏 Por Paradas</button>
            </div>

            <div class="ranking-table-container">
                <table class="ranking-table" role="table">
                    <thead>
                        <tr>
                            <th>Posição</th>
                            <th>Prefixo</th>
                            <th>Linha</th>
                            <th>Status</th>
                            <th>${getRankingColumnHeader(state.reportType)}</th>
                            <th>Passageiros</th>
                            <th>Capacidade</th>
                            <th>Ocupação</th>
                            <th>Parada Atual</th>
                        </tr>
                    </thead>
                    <tbody id="rankingBody">
                        ${renderRankingRows(rankingData)}
                    </tbody>
                </table>
            </div>
        </section>
    `;

    // Attach event listeners
    document.getElementById('backToFleet').addEventListener('click', () => switchView('fleet'));
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            state.reportType = e.currentTarget.dataset.tab;
            renderReportsView();
        });
    });
}

/**
 * Get ranking column header based on type
 */
function getRankingColumnHeader(type) {
    const headers = {
        'danos': 'Danos',
        'passageiros-minuto': 'Média/Min',
        'alfabetico': 'Ordem',
        'id': 'ID',
        'paradas': 'Nº Paradas'
    };
    return headers[type] || 'Valor';
}

/**
 * Render ranking table rows
 */
function renderRankingRows(data) {
    if (!data || data.length === 0) {
        return '<tr><td colspan="9" class="empty-ranking">Nenhum dado disponível</td></tr>';
    }

    return data.map((bus, index) => {
        const percent = calculateOccupancy(bus.passageirosAtuais, bus.capacidadeMaxima);
        const status = getOccupancyStatus(percent);
        const statusClass = getStatusClass(bus.status);
        const statusText = getStatusText(bus.status);

        let rankingValue = '';
        switch (state.reportType) {
            case 'danos':
                rankingValue = bus.contadorDanosSuperlotacao || 0;
                break;
            case 'passageiros-minuto':
                rankingValue = bus.totalPassageirosMinuto ? bus.totalPassageirosMinuto.toFixed(1) : '0.0';
                break;
            case 'alfabetico':
                rankingValue = bus.prefixo;
                break;
            case 'id':
                rankingValue = bus.id;
                break;
            case 'paradas':
                rankingValue = bus.paradas ? bus.paradas.length : 15;
                break;
        }

        const paradaAtual = bus.paradaAtual ? bus.paradaAtual.nome : '—';

        return `
            <tr>
                <td class="rank-position">#${index + 1}</td>
                <td><strong>#${bus.prefixo}</strong></td>
                <td>${escapeHtml(bus.linha)}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td class="rank-value">${rankingValue}</td>
                <td>${bus.passageirosAtuais}</td>
                <td>${bus.capacidadeMaxima}</td>
                <td><span class="occupancy-percent ${status}">${percent}%</span></td>
                <td>${paradaAtual}</td>
            </tr>
        `;
    }).join('');
}

/**
 * Switch between fleet, reports, and analytics views
 */
function switchView(view) {
    state.currentView = view;

    // Update nav button active states
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === view);
    });

    // Hide all views
    document.querySelectorAll('.view').forEach(v => {
        v.classList.remove('active');
        v.hidden = true;
    });

    // Show selected view
    const targetView = document.getElementById(`view${view.charAt(0).toUpperCase() + view.slice(1)}`);
    if (targetView) {
        targetView.classList.add('active');
        targetView.hidden = false;
    }

    // Render content based on view
    if (view === 'fleet') {
        renderFleetGrid(state.buses);
        renderSummaryStats(state.buses);
    } else if (view === 'reports') {
        renderReportsView();
    } else if (view === 'analytics') {
        renderAnalyticsView();
    }
}

/**
 * Go to home view (fleet)
 */
function goHome() {
    switchView('fleet');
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
    button.innerHTML = '<span class="btn-icon" aria-hidden="true">⏳</span> Processando...';

    try {
        const updatedBus = await postAction(busId, 'embarque', quantidade);
        updateBusInState(updatedBus);
        renderSingleBusUpdate(updatedBus);
        renderSummaryStats(state.buses);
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
    button.innerHTML = '<span class="btn-icon" aria-hidden="true">⏳</span> Processando...';

    try {
        const updatedBus = await postAction(busId, 'desembarque', quantidade);
        updateBusInState(updatedBus);
        renderSingleBusUpdate(updatedBus);
        renderSummaryStats(state.buses);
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
 * Handle detalhes button click
 */
function handleDetalhes(event) {
    const busId = event.currentTarget.dataset.busId;
    state.selectedBusId = busId;
    showToast('info', 'Detalhes', 'Visualização detalhada será implementada na próxima sprint com mapa de paradas.');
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
    document.querySelectorAll('.btn-detalhes').forEach(btn => {
        btn.replaceWith(btn.cloneNode(true));
    });

    document.querySelectorAll('.btn-embarque').forEach(btn => {
        btn.addEventListener('click', handleEmbarque);
    });
    document.querySelectorAll('.btn-desembarque').forEach(btn => {
        btn.addEventListener('click', handleDesembarque);
    });
    document.querySelectorAll('.btn-detalhes').forEach(btn => {
        btn.addEventListener('click', handleDetalhes);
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
    const statusClass = getStatusClass(bus.status);
    const statusText = getStatusText(bus.status);
    const progressWidth = Math.min(percent, 100);

    // Update status badge
    const statusBadge = card.querySelector('.status-badge');
    if (statusBadge) {
        statusBadge.className = `status-badge ${statusClass}`;
        statusBadge.textContent = statusText;
    }

    // Update damage badge
    let damageBadge = card.querySelector('.damage-badge');
    if (bus.contadorDanosSuperlotacao > 0) {
        if (!damageBadge) {
            damageBadge = document.createElement('span');
            damageBadge.className = 'damage-badge';
            card.querySelector('.card-status-row').appendChild(damageBadge);
        }
        damageBadge.textContent = `⚠ ${bus.contadorDanosSuperlotacao} dano(s)`;
    } else if (damageBadge) {
        damageBadge.remove();
    }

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

    // Update stops info
    const paradaAtual = bus.paradaAtual ? bus.paradaAtual.nome : '—';
    const paradaOrdem = bus.paradaAtual ? bus.paradaAtual.ordem : '—';
    const totalParadas = bus.paradas ? bus.paradas.length : 15;
    const stopValues = card.querySelectorAll('.stop-value');
    if (stopValues.length >= 3) {
        stopValues[0].textContent = `${paradaAtual} (${paradaOrdem}/${totalParadas})`;
        stopValues[1].textContent = bus.totalPassageirosMinuto ? bus.totalPassageirosMinuto.toFixed(1) : '0.0';
        stopValues[2].textContent = `${bus.minutosEmOperacao || 0} min`;
    }

    // Update timestamp
    card.querySelector('.timestamp-value').textContent = formatRelativeTime(bus.ultimaAtualizacao);
    card.querySelector('.timestamp-value').dateTime = bus.ultimaAtualizacao;

    // Update progressbar aria
    card.querySelector('.progress-track').setAttribute('aria-valuenow', percent);

    // Update button states
    const isOperando = bus.status === 'EM_OPERACAO';
    card.querySelectorAll('.btn-embarque, .btn-desembarque').forEach(btn => {
        btn.disabled = !isOperando;
    });
    card.querySelectorAll('.controls-input').forEach(input => {
        input.disabled = !isOperando;
    });

    // Add/remove em-reparo class
    if (bus.status === 'EM_REPARO') {
        card.classList.add('em-reparo');
    } else {
        card.classList.remove('em-reparo');
    }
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
        
        if (state.currentView === 'fleet') {
            renderFleetGrid(buses);
            renderSummaryStats(buses);
        }
        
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
 * Main init function
 */
async function init() {
    console.log('[Monitor Catraca] Inicializando...');

    cacheElements();
    showSkeletons();

    // Fetch empresas first
    try {
        state.empresas = await fetchEmpresas();
    } catch (error) {
        console.warn('[Monitor] Não foi possível buscar empresas:', error);
    }

    startPolling();

    // Pause polling when tab is not visible
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Handle page unload
    window.addEventListener('beforeunload', stopPolling);

    // Navigation event listeners
    setupNavigation();

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // R key to force refresh
        if (e.key === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== 'INPUT') {
            e.preventDefault();
            pollOnce();
        }
        // Escape to go back to fleet from reports/analytics
        if (e.key === 'Escape' && state.currentView !== 'fleet') {
            switchView('fleet');
        }
    });

    console.log('[Monitor Catraca] Pronto!');
}

/**
 * Setup navigation event listeners
 */
function setupNavigation() {
    // Home button
    const btnHome = document.getElementById('btnHome');
    if (btnHome) {
        btnHome.addEventListener('click', goHome);
    }

    // Nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            if (view) {
                switchView(view);
            }
        });
    });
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
    switchView,
    goHome,
    CONFIG
};