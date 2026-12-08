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
    POLL_INTERVAL: 2000, // 2 seconds (sync com backend tick)
    MAX_QUANTITY: 15,
    TOAST_DURATION: 4000,
    SELECTORS: {
        fleetGrid: '#fleetGrid',
        emptyState: '#emptyState',
        totalPassengers: '#totalPassengers',
        activeBuses: '#activeBuses',
        overcrowdedCount: '#overcrowdedCount',
        lastSync: '#lastSync',
        liveIndicator: '#liveIndicator',
        toastContainer: '#toastContainer',
        buscaOnibus: '#busca-onibus',
        sugestoesBusca: '#sugestoes-busca',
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
    currentView: 'fleet', // 'fleet' | 'reports' | 'analytics'
    selectedBusId: null,
    paradaFormBusId: null, // ID do ônibus com formulário de parada inline aberto
    reportType: 'alfabetico' // 'alfabetico' | 'id'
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

function getOccupancyLabel(percent) {
    if (percent <= 60) return 'Lotação normal';
    if (percent <= 100) return 'Lotação alta';
    return 'Superlotado';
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
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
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
// Analytics API Functions
// ========================================

/**
 * Calcula estatísticas globais a partir dos dados de ônibus já carregados
 * (substitui endpoint inexistente /api/onibus/empresa/{id}/estatisticas)
 */
function calcularEstatisticasGlobais(buses) {
    if (!buses || buses.length === 0) {
        return { mediaSuperlotacao: 0, picoSuperlotacao: 0, totalDanos: 0 };
    }

    const ocupacoes = buses.map(b => {
        if (!b.capacidadeMaxima || b.capacidadeMaxima === 0) return 0;
        return (b.passageirosAtuais / b.capacidadeMaxima) * 100;
    });

    const mediaSuperlotacao = ocupacoes.reduce((a, b) => a + b, 0) / ocupacoes.length;
    const picoSuperlotacao = Math.max(...ocupacoes);
    const totalDanos = buses.reduce((a, b) => a + (b.contadorDanosSuperlotacao || 0), 0);

    return { mediaSuperlotacao, picoSuperlotacao, totalDanos };
}

/**
 * Retorna paradas com dano a partir dos dados locais.
 * Endpoint /estatisticas/paradas-dano não existe no back-end;
 * retorna array vazio até que seja implementado.
 */
function obterParadasDano() {
    return [];
}

/**
 * Retorna histórico de trajetos a partir dos dados locais.
 * Endpoint /trajetos não existe no back-end;
 * retorna array vazio até que seja implementado.
 */
function obterHistoricoTrajetos() {
    return [];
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
    const ultimaParada = totalParadas - 1;

    // Calcular tempo de reparo se estiver em reparo
    let repairTimeHtml = '';
    if (bus.status === 'EM_REPARO' && bus.tempoEmReparoSegundos !== undefined && bus.tempoEmReparoSegundos !== null) {
        const repairTime = formatRepairTime(bus.tempoEmReparoSegundos);
        const repairStart = bus.reparoInicioEm ? formatRelativeTime(bus.reparoInicioEm) : '—';
        repairTimeHtml = `
            <div class="card-repair-info">
                <div class="stop-info">
                    <span class="stop-label">Tempo em Reparo:</span>
                    <span class="stop-value repair-time">${repairTime}</span>
                </div>
                <div class="stop-info">
                    <span class="stop-label">Iniciado em:</span>
                    <span class="stop-value">${repairStart}</span>
                </div>
                <div class="stop-info">
                    <span class="stop-label">Auto-retorno em:</span>
                    <span class="stop-value auto-return">${30 - bus.tempoEmReparoSegundos > 0 ? (30 - bus.tempoEmReparoSegundos) + 's' : 'Agora'}</span>
                </div>
            </div>
        `;
    }

    return `
        <article class="bus-card ${isOvercrowded ? 'overcrowded' : ''} ${bus.status === 'EM_REPARO' ? 'em-reparo' : ''}" data-bus-id="${bus.id}" role="listitem">
            <header class="card-header">
                <span class="card-prefix">${bus.prefixo}</span>
                <span class="card-line">${escapeHtml(bus.linha)}</span>
            </header>

            <div class="card-status-row">
                <span class="status-badge ${statusClass}">${statusText}</span>
            </div>

            <div class="card-occupancy">
                <div class="occupancy-main">
                    <div class="occupancy-numbers">
                        <span class="occupancy-current">${bus.passageirosAtuais}</span>
                        <span class="occupancy-separator">/</span>
                        <span class="occupancy-max">${bus.capacidadeMaxima}</span>
                        <span class="occupancy-unit">passageiros</span>
                    </div>
                    <span class="occupancy-percent ${status}" aria-label="${getOccupancyLabel(percent)}">${percent}% <span class="visually-hidden">${getOccupancyLabel(percent)}</span></span>
                </div>

                <div class="progress-track" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="${bus.capacidadeMaxima * 2}" aria-label="Ocupação do ônibus ${bus.prefixo}">
                    <div class="progress-bar ${status}" style="width: ${progressWidth}%"></div>
                </div>

                ${isOvercrowded ? '<span class="overcrowded-badge" aria-label="Superlotado">⚠ SUPERLOTADO</span>' : ''}
            </div>

            <div class="card-stops">
                <div class="stop-info">
                    <span class="stop-label">Parada Atual:</span>
                    <span class="stop-value">${paradaAtual} (Parada ${paradaOrdem} de ${ultimaParada})</span>
                </div>
            </div>

            ${repairTimeHtml}

            <!-- Botão para abrir seleção de parada inline -->
            <button class="btn btn-mobile" data-bus-id="${bus.id}" onclick="abrirSelecaoParadaInline(${bus.id})">
                📱 Exibir em mobile
            </button>

            <!-- Caixa de seleção de parada inline (aparece dentro deste card) -->
            <div class="parada-inline" id="parada-inline-${bus.id}" style="display: none;"></div>

            <div class="card-timestamp">
                <span class="timestamp-label">Última atualização</span>
                <time class="timestamp-value" datetime="${bus.ultimaAtualizacao}">${relativeTime}</time>
            </div>
        </article>
    `;
}

/**
 * Format repair time in seconds to human readable format
 */
function formatRepairTime(seconds) {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}min ${secs}s`;
}

/**
 * Valida e sanitiza o número da parada digitado pelo usuário (base 0).
 * Aceita inteiros de 0 até totalParadas - 1.
 * Retorna o número válido ou null se inválido
 */
function validarParada(numeroParada, totalParadas) {
    const str = String(numeroParada).trim();
    if (!/^\d+$/.test(str)) return null;
    const num = Number.parseInt(str, 10);
    if (!Number.isInteger(num) || num < 0 || num > totalParadas - 1) {
        return null;
    }
    return num;
}

/**
 * Atualiza o cartão do ônibus selecionado na frota para destacar
 */
function destacarOnibusNoGrid(busId) {
    // Remove destaque anterior
    document.querySelectorAll('.bus-card.selecionado-para-mobile').forEach(card => {
        card.classList.remove('selecionado-para-mobile');
    });

    // Adiciona destaque ao novo
    const card = document.querySelector(`.bus-card[data-bus-id="${busId}"]`);
    if (card) {
        card.classList.add('selecionado-para-mobile');
        card.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
}

/**
 * Render all buses to the grid
 */
function renderFleetGrid(buses) {
    const grid = elements.fleetGrid;
    const emptyState = elements.emptyState;

    if (!grid) return;

    if (!buses || buses.length === 0) {
        grid.innerHTML = '';
        if (emptyState) emptyState.hidden = false;
        return;
    }

    if (emptyState) emptyState.hidden = true;
    grid.innerHTML = buses.map(renderBusCard).join('');
}

/**
 * Render summary stats cards
 */
function renderSummaryStats(buses) {
    if (!elements.totalPassengers || !elements.activeBuses || !elements.overcrowdedCount) return;

    const totalPassengers = buses.reduce((sum, bus) => sum + (bus.passageirosAtuais || 0), 0);
    const activeBuses = buses.filter(b => b.status === 'EM_OPERACAO').length;
    const overcrowded = buses.filter(bus => bus.passageirosAtuais > bus.capacidadeMaxima).length;

    elements.totalPassengers.textContent = formatNumber(totalPassengers);
    elements.activeBuses.textContent = formatNumber(activeBuses);
    elements.overcrowdedCount.textContent = formatNumber(overcrowded);
}

/**
 * Update live indicator and sync time
 */
function updateLiveIndicator() {
    if (!elements.lastSync || !elements.liveIndicator) return;

    const now = new Date();
    state.lastFetchTime = now;
    const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    elements.lastSync.textContent = `Última sincronização: ${timeStr}`;

    // Ensure live indicator shows active
    elements.liveIndicator.classList.add('active');
    const liveText = elements.liveIndicator.querySelector('.live-text');
    const liveDot = elements.liveIndicator.querySelector('.live-dot');
    if (liveText) liveText.textContent = 'AO VIVO';
    if (liveDot) liveDot.style.background = 'var(--color-neon-green)';
}

/**
 * Show connection error state
 */
function showConnectionError() {
    if (!elements.liveIndicator) return;

    elements.liveIndicator.classList.remove('active');
    const liveText = elements.liveIndicator.querySelector('.live-text');
    const liveDot = elements.liveIndicator.querySelector('.live-dot');
    if (liveText) liveText.textContent = 'DESCONECTADO';
    if (liveDot) liveDot.style.background = '#ff4757';
}

// ========================================
// Reports/Rankings View
// ========================================

/**
 * Render reports section
 */
async function renderReportsView() {
    const viewReports = document.getElementById('viewReports');
    if (!viewReports) return;

    const empresas = await fetchEmpresas();
    const empresaId = empresas.length > 0 ? empresas[0].id : null;

    if (!empresaId) {
        viewReports.innerHTML = `
            <section class="reports-section">
                <div class="reports-header">
                    <button class="btn btn-back" id="backToFleet">
                        <span class="btn-icon" aria-hidden="true">←</span> Voltar à Frota
                    </button>
                    <h2>Tabela da Frota</h2>
                </div>
                <div class="empty-state">
                    <div class="empty-icon" aria-hidden="true">📊</div>
                    <p>Nenhuma empresa cadastrada.</p>
                </div>
            </section>
        `;
        const backBtn = document.getElementById('backToFleet');
        if (backBtn) backBtn.addEventListener('click', () => switchView('fleet'));
        return;
    }

    // Fetch current ranking based on report type
    const rankingData = await fetchRanking(empresaId, state.reportType);

    // Reorganize: N.2 must come right after its corresponding N.1
    const sortedData = sortBusesByLineAndOrder(rankingData);

    viewReports.innerHTML = `
        <section class="reports-section">
            <div class="reports-header">
                <button class="btn btn-back" id="backToFleet">
                    <span class="btn-icon" aria-hidden="true">←</span> Voltar à Frota
                </button>
                <h2>Tabela da Frota</h2>
            </div>

            <div class="reports-tabs" role="tablist">
                <button class="tab-btn ${state.reportType === 'alfabetico' ? 'active' : ''}" data-tab="alfabetico" role="tab">🔤 Alfabético</button>
                <button class="tab-btn ${state.reportType === 'id' ? 'active' : ''}" data-tab="id" role="tab">🔢 Por ID</button>
            </div>

            <div class="ranking-table-container">
                <table class="ranking-table" role="table">
                    <thead>
                        <tr>
                            <th scope="col">ID</th>
                            <th scope="col">Linha</th>
                            <th scope="col">Status</th>
                            <th scope="col">Passageiros</th>
                            <th scope="col">Capacidade</th>
                            <th scope="col">Ocupação</th>
                            <th scope="col">Parada Atual</th>
                        </tr>
                    </thead>
                    <tbody id="rankingBody">
                        ${renderRankingRows(sortedData)}
                    </tbody>
                </table>
            </div>
        </section>
    `;

    // Attach event listeners
    const backBtn = document.getElementById('backToFleet');
    if (backBtn) backBtn.addEventListener('click', () => switchView('fleet'));
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            state.reportType = e.currentTarget.dataset.tab;
            renderReportsView();
        });
    });
}

/**
 * Sort buses so that bus N.2 comes right after its corresponding N.1.
 * Groups by line number prefix and orders by ordem da linha (1 before 2).
 */
function sortBusesByLineAndOrder(buses) {
    if (!buses || buses.length === 0) return buses;

    const groups = new Map();
    buses.forEach(bus => {
        const prefixo = bus.prefixo || '';
        const baseMatch = prefixo.match(/^(\d+)\s*N\.\s*\d/);
        const base = baseMatch ? baseMatch[1] : prefixo;
        if (!groups.has(base)) groups.set(base, []);
        groups.get(base).push(bus);
    });

    const result = [];
    groups.forEach(group => {
        group.sort((a, b) => {
            const ordemA = a.numeroOrdemLinha || 1;
            const ordemB = b.numeroOrdemLinha || 1;
            return ordemA - ordemB;
        });
        result.push(...group);
    });

    return result;
}

/**
 * Get alphabetical sort key: consider only what comes after the prefix (N.1 or N.2).
 * Extracts the line name ignoring the bus number and N.1/N.2 suffix.
 */
function getAlphaSortKey(bus) {
    const linha = bus.linha || '';
    return linha.trim().toLowerCase();
}

/**
 * Get ranking column header based on type
 */
function getRankingColumnHeader(type) {
    const headers = {
        'alfabetico': 'Ordem',
        'id': 'ID'
    };
    return headers[type] || 'Valor';
}

/**
 * Render ranking table rows
 */
function renderRankingRows(data) {
    if (!data || data.length === 0) {
        return '<tr><td colspan="7" class="empty-ranking">Nenhum dado disponível</td></tr>';
    }

    let displayData = data;
    if (state.reportType === 'alfabetico') {
        displayData = [...data].sort((a, b) => {
            const keyA = getAlphaSortKey(a);
            const keyB = getAlphaSortKey(b);
            return keyA.localeCompare(keyB);
        });
    }

    return displayData.map((bus) => {
        const percent = calculateOccupancy(bus.passageirosAtuais, bus.capacidadeMaxima);
        const status = getOccupancyStatus(percent);
        const statusClass = getStatusClass(bus.status);
        const statusText = getStatusText(bus.status);

        const paradaAtual = bus.paradaAtual ? bus.paradaAtual.nome : '—';

        return `
            <tr>
                <td class="rank-id">#${bus.id}</td>
                <td>${escapeHtml(bus.linha)}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>${bus.passageirosAtuais}</td>
                <td>${bus.capacidadeMaxima}</td>
                <td><span class="occupancy-percent ${status}" aria-label="${getOccupancyLabel(percent)}">${percent}% <span class="visually-hidden">${getOccupancyLabel(percent)}</span></span></td>
                <td>${paradaAtual}</td>
            </tr>
        `;
    }).join('');
}

/**
 * Filtra ônibus por prefixo ou linha (busca rápida)
 */
function buscarOnibus(termo) {
    if (!termo || termo.trim().length === 0) return [];
    const t = termo.trim().toLowerCase();
    return state.buses.filter(b => {
        const p = (b.prefixo || '').toLowerCase();
        const l = (b.linha || '').toLowerCase();
        return p.includes(t) || l.includes(t);
    });
}

/**
 * Renderiza a lista de sugestões da busca no dropdown flutuante
 */
function renderSugestoesBusca(resultados) {
    const container = document.getElementById('sugestoes-busca');
    if (!container) return;

    if (!resultados || resultados.length === 0) {
        container.innerHTML = '<div class="sugestao-vazia">Nenhum ônibus encontrado</div>';
        container.classList.add('visible');
        return;
    }

    container.innerHTML = resultados.map(bus => {
        const percent = calculateOccupancy(bus.passageirosAtuais, bus.capacidadeMaxima);
        const status = getOccupancyStatus(percent);
        const statusClass = getStatusClass(bus.status);
        const statusText = getStatusText(bus.status);
        const parada = bus.paradaAtual ? bus.paradaAtual.nome : '—';
        return `
            <div class="sugestao-item" data-bus-id="${bus.id}">
                <span class="prefixo">${escapeHtml(bus.prefixo)}</span>
                <span class="linha">${escapeHtml(bus.linha)}</span>
                <span class="status status-${status}">${statusText}</span>
            </div>
        `;
    }).join('');

    // Adiciona eventos de clique em cada item
    container.querySelectorAll('.sugestao-item').forEach(item => {
        item.addEventListener('click', () => {
            const id = parseInt(item.dataset.busId);
            selecionarOnibus(id);
        });
    });

    container.classList.add('visible');
}

/**
 * Abre a caixa de seleção de parada inline dentro do card do ônibus.
 * Exibe intervalo dinâmico: 0 a ultimaParada (totalParadas - 1).
 * Apenas um formulário por vez fica aberto.
 */
function abrirSelecaoParadaInline(busId) {
    const bus = state.buses.find(b => b.id === busId);
    if (!bus) {
        showToast('error', 'Ônibus não encontrado', 'Não foi possível encontrar o ônibus selecionado.');
        return;
    }

    // Fecha qualquer caixa inline aberta em outro card
    fecharSelecaoParadaInline();
    state.paradaFormBusId = busId;

    const totalParadas = bus.paradas ? bus.paradas.length : 15;
    const ultimaParada = totalParadas - 1;

    const container = document.getElementById('parada-inline-' + busId);
    if (!container) return;

    container.innerHTML = '<div class="parada-form">' +
        '<div class="parada-form-header">' +
        '<span class="parada-form-title">Parada de espera (0 a ' + ultimaParada + '):</span>' +
        '<button class="parada-btn-cancel" onclick="fecharSelecaoParadaInline()">✕</button>' +
        '</div>' +
        '<input type="number" id="parada-input-' + busId + '" min="0" max="' + ultimaParada + '" step="1" placeholder="0" autocomplete="off" />' +
        '<div class="parada-form-actions">' +
        '<button class="parada-btn-confirm" onclick="confirmarSelecaoParadaInline(' + busId + ')">Abrir em Mobile</button>' +
        '<button class="parada-btn-cancel" onclick="fecharSelecaoParadaInline()">Cancelar</button>' +
        '</div>' +
        '<p id="parada-erro-' + busId + '" class="parada-error"></p>' +
        '</div>';
    container.style.display = 'block';

    // Foco automático no input
    const input = document.getElementById('parada-input-' + busId);
    if (input) {
        input.focus();
    }

    // Enter para confirmar, Esc para cancelar
    container.onkeydown = function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            confirmarSelecaoParadaInline(busId);
        } else if (e.key === 'Escape') {
            fecharSelecaoParadaInline();
        }
    };
}

/**
 * Confirma a seleção de parada e abre o mobile em nova aba.
 * Valida estritamente: apenas inteiros de 0 até ultimaParada.
 */
function confirmarSelecaoParadaInline(busId) {
    const input = document.getElementById('parada-input-' + busId);
    const erro = document.getElementById('parada-erro-' + busId);
    const container = document.getElementById('parada-inline-' + busId);

    if (!input || !erro || !container) return;

    const valorStr = input.value.trim();
    // Validação estrita: apenas dígitos, sem sinal, sem decimais, sem letras
    if (!/^\d+$/.test(valorStr)) {
        erro.textContent = 'Digite apenas números inteiros (0 a ' + (bus.paradas ? bus.paradas.length - 1 : 14) + ').';
        erro.classList.add('visible');
        input.focus();
        return;
    }

    const valor = Number.parseInt(valorStr, 10);
    const bus = state.buses.find(b => b.id === busId);
    const totalParadas = bus && bus.paradas ? bus.paradas.length : 15;
    const ultimaParada = totalParadas - 1;

    if (valor < 0 || valor > ultimaParada) {
        erro.textContent = 'Parada fora do intervalo válido (0 a ' + ultimaParada + ').';
        erro.classList.add('visible');
        input.focus();
        return;
    }

    erro.classList.remove('visible');

    // Fecha a caixa inline
    container.style.display = 'none';
    state.paradaFormBusId = null;

    // Abre nova aba com o mobile
    const url = '/mobile.html?id=' + busId + '&paradaUsuario=' + valor;
    try {
        window.open(url, '_blank');
    } catch (e) {
        // Fallback se popup for bloqueado
        window.location.href = url;
    }
}

/**
 * Fecha a caixa de seleção de parada inline
 */
function fecharSelecaoParadaInline() {
    document.querySelectorAll('.parada-inline').forEach(el => {
        el.style.display = 'none';
        el.innerHTML = '';
    });
    state.paradaFormBusId = null;
}


/**
 * Seleciona um ônibus da busca: fecha dropdown, rola até o card e destaca
 */
function selecionarOnibus(busId) {
    // Fecha dropdown
    const container = document.getElementById('sugestoes-busca');
    if (container) {
        container.classList.remove('visible');
        container.innerHTML = '';
    }

    // Limpa o input
    const input = document.getElementById('busca-onibus');
    if (input) input.value = '';

    // Se estiver em outra view, volta para frota
    if (state.currentView !== 'fleet') {
        switchView('fleet');
    }

    // Aguarda renderização e rola até o card
    setTimeout(() => {
        scrollParaOnibus(busId);
    }, 100);
}

/**
 * Rola a página até o card do ônibus e destaca brevemente
 */
function scrollParaOnibus(busId) {
    const card = document.querySelector(`.bus-card[data-bus-id="${busId}"]`);
    if (!card) {
        console.warn('[Monitor] Ônibus ' + busId + ' não encontrado no DOM');
        return;
    }

    // Remove destaque anterior se houver
    const anterior = document.querySelector('.bus-card.destacado');
    if (anterior) anterior.classList.remove('destacado');

    // Adiciona destaque
    card.classList.add('destacado');

    // Rola suavemente até o card
    card.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });

    // Remove destaque após 4,5 segundos
    setTimeout(() => {
        card.classList.remove('destacado');
    }, 4500);
}

/**
 * Switch between fleet, reports, and analytics views.
 * Garante que apenas a aba ativa fique visível.
 */
function switchView(view) {
    state.currentView = view;

    // Update nav button active states
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === view);
    });

    // Hide ALL views first (isolation)
    document.querySelectorAll('.view').forEach(v => {
        v.classList.remove('active');
        v.hidden = true;
    });

    // Show selected view only
    const targetView = document.getElementById('view' + view.charAt(0).toUpperCase() + view.slice(1));
    if (targetView) {
        targetView.classList.add('active');
        targetView.hidden = false;

        // Move focus to the view title for keyboard users
        const viewTitle = targetView.querySelector('h2');
        if (viewTitle) {
            viewTitle.setAttribute('tabindex', '-1');
            viewTitle.focus();
        }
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
/**
 * Handle detalhes button click (future use)
 */
function handleDetalhes(event) {
    const busId = event.currentTarget.dataset.busId;
    state.selectedBusId = busId;
    showToast('info', 'Detalhes', 'Visualização detalhada será implementada na próxima sprint com mapa de paradas.');
}

/**
 * Update a single bus card in DOM without full re-render.
 * Preserva o formulário inline se estiver aberto neste card.
 */
function renderSingleBusUpdate(bus) {
    // Não sobrescrever o card se estiver com formulário de parada aberto
    if (state.paradaFormBusId === bus.id) {
        return;
    }

    const card = document.querySelector(`.bus-card[data-bus-id="${bus.id}"]`);
    if (!card) return;

    const percent = calculateOccupancy(bus.passageirosAtuais, bus.capacidadeMaxima);
    const status = getOccupancyStatus(percent);
    const isOvercrowded = bus.passageirosAtuais > bus.capacidadeMaxima;
    const relativeTime = formatRelativeTime(bus.ultimaAtualizacao);
    const statusClass = getStatusClass(bus.status);
    const statusText = getStatusText(bus.status);
    const progressWidth = Math.min(percent, 100);
    const ultimaParada = (bus.paradas ? bus.paradas.length : 15) - 1;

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
            const statusRow = card.querySelector('.card-status-row');
            if (statusRow) statusRow.appendChild(damageBadge);
        }
        damageBadge.textContent = `⚠ ${bus.contadorDanosSuperlotacao} dano(s)`;
    } else if (damageBadge) {
        damageBadge.remove();
    }

    // Update occupancy numbers
    const occupancyCurrent = card.querySelector('.occupancy-current');
    const occupancyMax = card.querySelector('.occupancy-max');
    if (occupancyCurrent) occupancyCurrent.textContent = bus.passageirosAtuais;
    if (occupancyMax) occupancyMax.textContent = bus.capacidadeMaxima;

    // Update percentage badge
    const percentEl = card.querySelector('.occupancy-percent');
    if (percentEl) {
        percentEl.textContent = percent + '%';
        percentEl.className = `occupancy-percent ${status}`;
    }

    // Update progress bar
    const progressBar = card.querySelector('.progress-bar');
    if (progressBar) {
        progressBar.style.width = progressWidth + '%';
        progressBar.className = `progress-bar ${status}`;
    }

    // Update overcrowded badge
    const existingBadge = card.querySelector('.overcrowded-badge');
    if (isOvercrowded && !existingBadge) {
        const badge = document.createElement('span');
        badge.className = 'overcrowded-badge';
        badge.setAttribute('aria-label', 'Superlotado');
        badge.textContent = '⚠ SUPERLOTADO';
        const occupancyDiv = card.querySelector('.card-occupancy');
        if (occupancyDiv) occupancyDiv.appendChild(badge);
        card.classList.add('overcrowded');
    } else if (!isOvercrowded && existingBadge) {
        existingBadge.remove();
        card.classList.remove('overcrowded');
    }

    // Update stops info (base 0: Parada X de ultimaParada)
    const paradaAtual = bus.paradaAtual ? bus.paradaAtual.nome : '—';
    const paradaOrdem = bus.paradaAtual ? bus.paradaAtual.ordem : '—';
    const stopValues = card.querySelectorAll('.stop-value');
    if (stopValues.length >= 1) {
        stopValues[0].textContent = paradaAtual + ' (Parada ' + paradaOrdem + ' de ' + ultimaParada + ')';
    }

    // Update repair time info if in repair
    if (bus.status === 'EM_REPARO') {
        updateRepairTimeDisplay(card, bus);
    } else {
        // Remove repair time display if no longer in repair
        const repairInfo = card.querySelector('.card-repair-info');
        if (repairInfo) repairInfo.remove();
    }

    // Update timestamp
    const timestampValue = card.querySelector('.timestamp-value');
    if (timestampValue) {
        timestampValue.textContent = formatRelativeTime(bus.ultimaAtualizacao);
        timestampValue.dateTime = bus.ultimaAtualizacao;
    }

    // Update progressbar aria
    const progressTrack = card.querySelector('.progress-track');
    if (progressTrack) {
        progressTrack.setAttribute('aria-valuenow', percent);
    }

    // Add/remove em-reparo class
    if (bus.status === 'EM_REPARO') {
        card.classList.add('em-reparo');
    } else {
        card.classList.remove('em-reparo');
    }
}

/**
 * Update repair time display on bus card
 */
function updateRepairTimeDisplay(card, bus) {
    let repairInfo = card.querySelector('.card-repair-info');

    if (!repairInfo) {
        // Create repair info section if it doesn't exist
        repairInfo = document.createElement('div');
        repairInfo.className = 'card-repair-info';
        // Insert after card-stops
        const cardStops = card.querySelector('.card-stops');
        if (cardStops) {
            cardStops.insertAdjacentElement('afterend', repairInfo);
        }
    }

    const repairTime = formatRepairTime(bus.tempoEmReparoSegundos || 0);
    const repairStart = bus.reparoInicioEm ? formatRelativeTime(bus.reparoInicioEm) : '—';
    const timeRemaining = Math.max(0, 30 - (bus.tempoEmReparoSegundos || 0));

    repairInfo.innerHTML = `
        <div class="stop-info">
            <span class="stop-label">Tempo em Reparo:</span>
            <span class="stop-value repair-time">${repairTime}</span>
        </div>
        <div class="stop-info">
            <span class="stop-label">Iniciado em:</span>
            <span class="stop-value">${repairStart}</span>
        </div>
        <div class="stop-info">
            <span class="stop-label">Auto-retorno em:</span>
            <span class="stop-value auto-return">${timeRemaining > 0 ? timeRemaining + 's' : 'Agora'}</span>
        </div>
    `;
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
 * Single polling cycle.
 * Se um formulário de parada estiver aberto (paradaFormBusId !== null),
 * não re-renderiza o grid para não destruir o formulário enquanto o usuário digita.
 */
async function pollOnce() {
    try {
        const buses = await fetchBuses();
        state.buses = buses;

        if (state.currentView === 'fleet') {
            // Não re-renderiza o grid enquanto um formulário de parada estiver aberto,
            // para não destruir o formulário enquanto o usuário digita.
            // Apenas atualiza as estatísticas resumidas.
            if (state.paradaFormBusId) {
                renderSummaryStats(buses);
            } else {
                renderFleetGrid(buses);
                renderSummaryStats(buses);
            }
        }

        updateLiveIndicator();
    } catch (error) {
        console.error('[Monitor] Falha no polling:', error);

        // Distinguir erro de rede de erro HTTP (regra de negócio)
        if (error.message && error.message.startsWith('HTTP')) {
            showConnectionError();
            showToast('error', 'Erro na API', error.message);
        } else {
            showConnectionError();
            showToast('error', 'Erro de conexão', 'Não foi possível sincronizar com a API. Tentando novamente...');
        }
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
    console.log('[Monitor] Polling iniciado (intervalo: 2s)');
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
            console.warn('[Monitor] Elemento não encontrado: ' + selector);
        }
    });
}

/**
 * Show skeleton loaders while first fetch
 */
function showSkeletons() {
    const grid = elements.fleetGrid;
    if (!grid) return;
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

    // Busca de ônibus
    const inputBusca = document.getElementById('busca-onibus');
    if (inputBusca) {
        let debounceTimer = null;
        inputBusca.addEventListener('input', (e) => {
            const termo = e.target.value;
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                if (termo.trim().length === 0) {
                    const container = document.getElementById('sugestoes-busca');
                    if (container) {
                        container.classList.remove('visible');
                        container.innerHTML = '';
                    }
                    return;
                }
                const resultados = buscarOnibus(termo);
                renderSugestoesBusca(resultados);
            }, 300);
        });

        // Fecha dropdown ao clicar fora
        document.addEventListener('click', (e) => {
            const container = document.getElementById('sugestoes-busca');
            const input = document.getElementById('busca-onibus');
            if (container && input && !container.contains(e.target) && e.target !== input) {
                container.classList.remove('visible');
                container.innerHTML = '';
            }
        });
    }

}

/**
 * Render analytics view
 */
function renderAnalyticsView() {
    const viewAnalytics = document.getElementById('viewAnalytics');
    if (!viewAnalytics) return;

    const stats = calcularEstatisticasGlobais(state.buses);

    viewAnalytics.innerHTML = `
        <section class="analytics-section">
            <div class="stats-grid" id="analyticsStats">
                <div class="stat-card">
                    <span class="stat-label">Média de Superlotação</span>
                    <span class="stat-value">${stats.mediaSuperlotacao.toFixed(1)}%</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Pico de Superlotação</span>
                    <span class="stat-value">${stats.picoSuperlotacao.toFixed(1)}%</span>
                </div>
                <div class="stat-card alert">
                    <span class="stat-label">Total de Danos</span>
                    <span class="stat-value">${stats.totalDanos}</span>
                </div>
            </div>

            <section class="paradas-criticas">
                <h3>Paradas Críticas (Mais Danos)</h3>
                <div class="paradas-chart" id="paradasChart">
                    <!-- Gráfico de barras das paradas críticas -->
                </div>
            </section>

            <section class="trajetos-historico">
                <h3>Histórico de Trajetos</h3>
                <table class="ranking-table">
                    <thead>
                        <tr>
                            <th scope="col">Ônibus</th>
                            <th scope="col">Início</th>
                            <th scope="col">Fim</th>
                            <th scope="col">Média Superlotação</th>
                            <th scope="col">Pico</th>
                            <th scope="col">Danos</th>
                        </tr>
                    </thead>
                    <tbody id="trajetosBody">
                        <!-- Linhas do histórico -->
                    </tbody>
                </table>
            </section>
        </section>
    `;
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
