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
    LINHAS_API_BASE: '/api/linhas',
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
    currentView: 'fleet', // 'fleet' | 'reports' | 'gerenciar'
    selectedBusId: null,
    paradaFormBusId: null, // ID do ônibus com formulário de parada inline aberto
    reportType: 'alfabetico', // 'alfabetico' | 'id'
    gerenciarBusca: '', // termo de busca na aba Gerenciar
    onibusParaDesativar: null, // ônibus aguardando confirmação de desativação
    onibusParaDeletar: null, // ônibus aguardando confirmação de exclusão
    linhas: [], // linhas cadastradas (para busca no cadastro)
    linhaSelecionada: null, // linha selecionada no cadastro (objeto Linha)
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
        'MANUTENCAO': 'status-manutencao',
        'DESATIVADO': 'status-desativado'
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
        'MANUTENCAO': 'Manutenção',
        'DESATIVADO': 'Desativado'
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
 * Fetch todas as linhas via GET /api/linhas
 */
async function fetchLinhas() {
    try {
        const response = await fetch(CONFIG.LINHAS_API_BASE, {
            headers: { 'Accept': 'application/json' },
            cache: 'no-cache'
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        state.linhas = Array.isArray(data) ? data : [];
        return state.linhas;
    } catch (error) {
        console.error('[Monitor] Erro ao buscar linhas:', error);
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
// API Functions - Gerenciamento de Ônibus
// ========================================

/**
 * Cadastra um novo ônibus via POST /api/onibus
 */
async function cadastrarOnibus(prefixo, linha, capacidadeMaxima) {
    const response = await fetch(CONFIG.API_BASE, {
        method: 'POST',
        headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: `prefixo=${encodeURIComponent(prefixo)}&linha=${encodeURIComponent(linha)}&capacidadeMaxima=${encodeURIComponent(capacidadeMaxima)}`
    });

    if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(errorText || `HTTP ${response.status}`);
    }

    return response.json();
}

/**
 * Desativa um ônibus via PATCH /api/onibus/{id}/desativar
 */
async function desativarOnibusApi(busId) {
    const response = await fetch(`${CONFIG.API_BASE}/${busId}/desativar`, {
        method: 'PATCH',
        headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    return response.json();
}

/**
 * Reativa um ônibus desativado via PATCH /api/onibus/{id}/reativar
 */
async function reativarOnibusApi(busId) {
    const response = await fetch(`${CONFIG.API_BASE}/${busId}/reativar`, {
        method: 'PATCH',
        headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    return response.json();
}

/**
 * Deleta um ônibus via DELETE /api/onibus/{id}
 */
async function deletarOnibusApi(busId) {
    const response = await fetch(`${CONFIG.API_BASE}/${busId}`, {
        method: 'DELETE',
        headers: { 'Accept': 'application/json' }
    });

    if (response.status === 404) {
        throw new Error('Ônibus não encontrado');
    }

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }

    return true;
}

// ========================================
// Analytics API Functions
// ========================================

/**
 * Calcula estatísticas globais a partir dos dados de ônibus já carregados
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
 */
function obterParadasDano() {
    return [];
}

/**
 * Retorna histórico de trajetos a partir dos dados locais.
 */
function obterHistoricoTrajetos() {
    return [];
}

// ========================================
// Render Functions
// ========================================

/**
 * Calculate safe total de paradas (fallback positivo quando paradas[] vem vazio da API)
 * A API retorna paradas[] como array vazio (lazy loading), então usamos:
 * Math.max(paradas.length, paradaAtual.ordem + 1, 15) para garantir nunca ser 0 ou negativo
 */
function calcularTotalParadas(bus) {
    const paradaCount = bus.paradas ? bus.paradas.length : 0;
    const paradaAtualOrdem = bus.paradaAtual ? bus.paradaAtual.ordem : 0;
    return Math.max(paradaCount, paradaAtualOrdem + 1, 15);
}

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
    const totalParadas = calcularTotalParadas(bus);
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
            <button class="btn btn-mobile" data-bus-id="${bus.id}" onclick="event.stopPropagation(); abrirSelecaoParadaInline(${bus.id})">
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
 * Aceita qualquer número inteiro >= 0. Não há teto máximo rígido para
 * não travar o usuário quando a API não retorna o total de paradas.
 * Retorna o número válido ou null se inválido
 */
function validarParada(numeroParada) {
    const str = String(numeroParada).trim();
    if (!/^\d+$/.test(str)) return null;
    const num = Number.parseInt(str, 10);
    if (!Number.isInteger(num) || num < 0) return null;
    return num;
}

/**
 * Atualiza o cartão do ônibus selecionado na frota para destacar
 */
function destacarOnibusNoGrid(busId) {
    document.querySelectorAll('.bus-card.selecionado-para-mobile').forEach(card => {
        card.classList.remove('selecionado-para-mobile');
    });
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

    const rankingData = await fetchRanking(empresaId, state.reportType);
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

function getAlphaSortKey(bus) {
    const linha = bus.linha || '';
    return linha.trim().toLowerCase();
}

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

function buscarOnibus(termo) {
    if (!termo || termo.trim().length === 0) return [];
    const t = termo.trim().toLowerCase();
    return state.buses.filter(b => {
        const p = (b.prefixo || '').toLowerCase();
        const l = (b.linha || '').toLowerCase();
        return p.includes(t) || l.includes(t);
    });
}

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

    fecharSelecaoParadaInline();
    state.paradaFormBusId = busId;

    const totalParadas = calcularTotalParadas(bus);
    const ultimaParada = totalParadas - 1;

    const container = document.getElementById('parada-inline-' + busId);
    if (!container) return;

    container.innerHTML = '<div class="parada-form">' +
        '<div class="parada-form-header">' +
        '<span class="parada-form-title">Parada de espera (0 a ' + ultimaParada + '):</span>' +
        '<button class="parada-btn-cancel" onclick="event.stopPropagation(); fecharSelecaoParadaInline()">✕</button>' +
        '</div>' +
        '<input type="number" id="parada-input-' + busId + '" min="0" max="' + ultimaParada + '" step="1" placeholder="0" autocomplete="off" />' +
        '<div class="parada-form-actions">' +
        '<button class="parada-btn-confirm" onclick="event.stopPropagation(); confirmarSelecaoParadaInline(' + busId + ')">Abrir em Mobile</button>' +
        '<button class="parada-btn-cancel" onclick="event.stopPropagation(); fecharSelecaoParadaInline()">Cancelar</button>' +
        '</div>' +
        '<p id="parada-erro-' + busId + '" class="parada-error"></p>' +
        '</div>';
    container.style.display = 'block';

    const input = document.getElementById('parada-input-' + busId);
    if (input) {
        input.focus();
    }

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
 * Valida: apenas inteiros >= 0. Não há teto máximo rígido.
 */
function confirmarSelecaoParadaInline(busId) {
    const input = document.getElementById('parada-input-' + busId);
    const erro = document.getElementById('parada-erro-' + busId);
    const container = document.getElementById('parada-inline-' + busId);

    if (!input || !erro || !container) return;

    const valorStr = input.value.trim();
    if (!/^\d+$/.test(valorStr)) {
        erro.textContent = 'Digite apenas números inteiros (0 ou maior).';
        erro.classList.add('visible');
        input.focus();
        return;
    }

    const valor = parseInt(valorStr, 10);
    if (valor < 0) {
        erro.textContent = 'Digite um número maior ou igual a zero.';
        erro.classList.add('visible');
        input.focus();
        return;
    }

    erro.classList.remove('visible');

    container.style.display = 'none';
    state.paradaFormBusId = null;

    const url = '/mobile.html?id=' + encodeURIComponent(busId) + '&paradaUsuario=' + encodeURIComponent(valor);
    try {
        const novaAba = window.open(url, '_blank');
        if (!novaAba || novaAba.closed || typeof novaAba.closed === 'undefined') {
            window.location.href = url;
        }
    } catch (e) {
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

function selecionarOnibus(busId) {
    const container = document.getElementById('sugestoes-busca');
    if (container) {
        container.classList.remove('visible');
        container.innerHTML = '';
    }

    const input = document.getElementById('busca-onibus');
    if (input) input.value = '';

    if (state.currentView !== 'fleet') {
        switchView('fleet');
    }

    setTimeout(() => {
        scrollParaOnibus(busId);
    }, 100);
}

function scrollParaOnibus(busId) {
    const card = document.querySelector(`.bus-card[data-bus-id="${busId}"]`);
    if (!card) {
        console.warn('[Monitor] Ônibus ' + busId + ' não encontrado no DOM');
        return;
    }

    const anterior = document.querySelector('.bus-card.destacado');
    if (anterior) anterior.classList.remove('destacado');

    card.classList.add('destacado');
    card.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });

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

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === view);
    });

    document.querySelectorAll('.view').forEach(v => {
        v.classList.remove('active');
        v.hidden = true;
    });

    const targetView = document.getElementById('view' + view.charAt(0).toUpperCase() + view.slice(1));
    if (targetView) {
        targetView.classList.add('active');
        targetView.hidden = false;

        const viewTitle = targetView.querySelector('h2');
        if (viewTitle) {
            viewTitle.setAttribute('tabindex', '-1');
            viewTitle.focus();
        }
    }

    if (view === 'fleet') {
        // Filtrar DESATIVADO da frota exibida
        const busesParaExibir = state.buses.filter(b => b.status !== 'DESATIVADO');
        renderFleetGrid(busesParaExibir);
        renderSummaryStats(busesParaExibir);
    } else if (view === 'reports') {
        renderReportsView();
    } else if (view === 'gerenciar') {
        renderGerenciarView();
    }
}

function goHome() {
    switchView('fleet');
}

// ========================================
// Toast Notifications
// ========================================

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

    setTimeout(() => removeToast(id), CONFIG.TOAST_DURATION);
}

function removeToast(id) {
    const toast = document.getElementById(id);
    if (toast) {
        toast.classList.add('removing');
        toast.addEventListener('animationend', () => toast.remove());
    }
}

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
    const totalParadas = calcularTotalParadas(bus);
    const ultimaParada = totalParadas - 1;

    const statusBadge = card.querySelector('.status-badge');
    if (statusBadge) {
        statusBadge.className = `status-badge ${statusClass}`;
        statusBadge.textContent = statusText;
    }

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

    const occupancyCurrent = card.querySelector('.occupancy-current');
    const occupancyMax = card.querySelector('.occupancy-max');
    if (occupancyCurrent) occupancyCurrent.textContent = bus.passageirosAtuais;
    if (occupancyMax) occupancyMax.textContent = bus.capacidadeMaxima;

    const percentEl = card.querySelector('.occupancy-percent');
    if (percentEl) {
        percentEl.textContent = percent + '%';
        percentEl.className = `occupancy-percent ${status}`;
    }

    const progressBar = card.querySelector('.progress-bar');
    if (progressBar) {
        progressBar.style.width = progressWidth + '%';
        progressBar.className = `progress-bar ${status}`;
    }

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

    const paradaAtual = bus.paradaAtual ? bus.paradaAtual.nome : '—';
    const paradaOrdem = bus.paradaAtual ? bus.paradaAtual.ordem : '—';
    const stopValues = card.querySelectorAll('.stop-value');
    if (stopValues.length >= 1) {
        stopValues[0].textContent = paradaAtual + ' (Parada ' + paradaOrdem + ' de ' + ultimaParada + ')';
    }

    if (bus.status === 'EM_REPARO') {
        updateRepairTimeDisplay(card, bus);
    } else {
        const repairInfo = card.querySelector('.card-repair-info');
        if (repairInfo) repairInfo.remove();
    }

    const timestampValue = card.querySelector('.timestamp-value');
    if (timestampValue) {
        timestampValue.textContent = formatRelativeTime(bus.ultimaAtualizacao);
        timestampValue.dateTime = bus.ultimaAtualizacao;
    }

    const progressTrack = card.querySelector('.progress-track');
    if (progressTrack) {
        progressTrack.setAttribute('aria-valuenow', percent);
    }

    if (bus.status === 'EM_REPARO') {
        card.classList.add('em-reparo');
    } else {
        card.classList.remove('em-reparo');
    }
}

function updateRepairTimeDisplay(card, bus) {
    let repairInfo = card.querySelector('.card-repair-info');

    if (!repairInfo) {
        repairInfo = document.createElement('div');
        repairInfo.className = 'card-repair-info';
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

function updateBusInState(updatedBus) {
    const index = state.buses.findIndex(b => b.id === updatedBus.id);
    if (index !== -1) {
        state.buses[index] = updatedBus;
    }
    renderSummaryStats(state.buses);
}

// ========================================
// Polling Logic
// ========================================

async function pollOnce() {
    try {
        const buses = await fetchBuses();
        state.buses = buses;

        if (state.currentView === 'fleet') {
            const busesParaExibir = buses.filter(b => b.status !== 'DESATIVADO');
            if (state.paradaFormBusId) {
                renderSummaryStats(busesParaExibir);
            } else {
                renderFleetGrid(busesParaExibir);
                renderSummaryStats(busesParaExibir);
            }
        } else if (state.currentView === 'gerenciar') {
            renderGerenciarView();
        }

        updateLiveIndicator();
    } catch (error) {
        console.error('[Monitor] Falha no polling:', error);

        if (error.message && error.message.startsWith('HTTP')) {
            showConnectionError();
            showToast('error', 'Erro na API', error.message);
        } else {
            showConnectionError();
            showToast('error', 'Erro de conexão', 'Não foi possível sincronizar com a API. Tentando novamente...');
        }
    }
}

function startPolling() {
    if (state.isPolling) return;
    state.isPolling = true;
    pollOnce();
    state.pollingTimer = setInterval(pollOnce, CONFIG.POLL_INTERVAL);
    console.log('[Monitor] Polling iniciado (intervalo: 2s)');
}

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

function cacheElements() {
    Object.entries(CONFIG.SELECTORS).forEach(([key, selector]) => {
        elements[key] = document.querySelector(selector);
        if (!elements[key]) {
            console.warn('[Monitor] Elemento não encontrado: ' + selector);
        }
    });
}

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

function handleVisibilityChange() {
    if (document.hidden) {
        stopPolling();
    } else {
        startPolling();
    }
}

async function init() {
    console.log('[Monitor Catraca] Inicializando...');

    cacheElements();
    showSkeletons();

    try {
        state.empresas = await fetchEmpresas();
    } catch (error) {
        console.warn('[Monitor] Não foi possível buscar empresas:', error);
    }

    try {
        await fetchLinhas();
    } catch (error) {
        console.warn('[Monitor] Não foi possível buscar linhas:', error);
    }

    startPolling();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', stopPolling);
    setupNavigation();

    document.addEventListener('keydown', (e) => {
        if (e.key === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== 'INPUT') {
            e.preventDefault();
            pollOnce();
        }
        if (e.key === 'Escape' && state.currentView !== 'fleet') {
            switchView('fleet');
        }
    });

    console.log('[Monitor Catraca] Pronto!');
}

function setupNavigation() {
    const btnHome = document.getElementById('btnHome');
    if (btnHome) {
        btnHome.addEventListener('click', goHome);
    }

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            if (view) {
                switchView(view);
            }
        });
    });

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
                <div class="paradas-chart" id="paradasChart"></div>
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
                    <tbody id="trajetosBody"></tbody>
                </table>
            </section>
        </section>
    `;
}

// ========================================
// Gerenciar View Functions
// ========================================

/**
 * Render the Gerenciar (Manage) view with stats, cadastro, desativados, and frota management
 */
async function renderGerenciarView() {
    const viewGerenciar = document.getElementById('viewGerenciar');
    if (!viewGerenciar) return;

    // Filter out DESATIVADO buses for the active fleet management table
    const busesAtivos = state.buses.filter(b => b.status !== 'DESATIVADO');
    const busesDesativados = state.buses.filter(b => b.status === 'DESATIVADO');

    // Apply search filter if active
    let busesFrotaFiltrados = busesAtivos;
    if (state.gerenciarBusca && state.gerenciarBusca.trim().length > 0) {
        const t = state.gerenciarBusca.trim().toLowerCase();
        busesFrotaFiltrados = busesAtivos.filter(b => {
            const p = (b.prefixo || '').toLowerCase();
            const l = (b.linha || '').toLowerCase();
            const idStr = (b.id || '').toString();
            return p.includes(t) || l.includes(t) || idStr.includes(t);
        });
    }

    let busesDesativadosFiltrados = busesDesativados;
    if (state.gerenciarBusca && state.gerenciarBusca.trim().length > 0) {
        const t = state.gerenciarBusca.trim().toLowerCase();
        busesDesativadosFiltrados = busesDesativados.filter(b => {
            const p = (b.prefixo || '').toLowerCase();
            const l = (b.linha || '').toLowerCase();
            const idStr = (b.id || '').toString();
            return p.includes(t) || l.includes(t) || idStr.includes(t);
        });
    }

    // Stats cards
    const totalAtivos = busesAtivos.length;
    const totalDesativados = busesDesativados.length;
    const totalFrota = totalAtivos + totalDesativados;
    const emOperacao = busesAtivos.filter(b => b.status === 'EM_OPERACAO').length;

    viewGerenciar.innerHTML = `
        <section class="gerenciar-section">
            <!-- Topo: Estatísticas preservadas -->
            <div class="stats-grid" id="gerenciarStats">
                <div class="stat-card">
                    <span class="stat-label">Total Frota</span>
                    <span class="stat-value">${totalFrota}</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Em Operação</span>
                    <span class="stat-value">${emOperacao}</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Desativados</span>
                    <span class="stat-value">${totalDesativados}</span>
                </div>
                <div class="stat-card alert">
                    <span class="stat-label">Ativos (não desativados)</span>
                    <span class="stat-value">${totalAtivos}</span>
                </div>
            </div>

            <!-- Seção 1: Cadastro de novo ônibus -->
            <section class="gerenciar-cadastro">
                <h3>Cadastrar Novo Ônibus</h3>
                <form id="formCadastroOnibus" class="cadastro-form">
                    <div class="form-row">
                        <label for="cadastro-linha">Linha/Rota:</label>
                        <div class="linha-busca-container">
                            <input type="text" id="cadastro-linha" placeholder="Pesquisar linha por código ou nome..." required maxlength="200" autocomplete="off"/>
                            <input type="hidden" id="cadastro-linha-id" value=""/>
                            <div id="cadastro-linha-sugestoes" class="sugestoes-linha" role="listbox"></div>
                        </div>
                        <p class="linha-info" id="linha-info-total"></p>
                    </div>
                    <div class="form-row">
                        <label for="cadastro-prefixo">Prefixo (ex: 6001 N. 1):</label>
                        <input type="text" id="cadastro-prefixo" placeholder="Ex: 6001 N. 1" required maxlength="20"/>
                    </div>
                    <div class="form-row">
                        <label for="cadastro-capacidade">Capacidade Máxima:</label>
                        <input type="number" id="cadastro-capacidade" value="60" min="1" required/>
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn btn-primary" id="btnCadastrarOnibus">Cadastrar Ônibus</button>
                        <button type="button" class="btn btn-secondary" id="btnCancelarCadastro">Cancelar</button>
                    </div>
                    <div id="msgCadastro" class="msg-cadastro"></div>
                </form>
            </section>

            <!-- Seção 2: Ônibus Desativados -->
            <section class="gerenciar-desativados">
                <h3>Ônibus Desativados (${busesDesativadosFiltrados.length})</h3>
                ${busesDesativadosFiltrados.length === 0
                    ? `
                    <div class="empty-state">
                        <div class="empty-icon" aria-hidden="true">🚌</div>
                        <p>Nenhum ônibus desativado.</p>
                    </div>
                    `
                    : `
                    <div class="table-container">
                        <table class="ranking-table" role="table">
                            <thead>
                                <tr>
                                    <th scope="col">ID</th>
                                    <th scope="col">Prefixo</th>
                                    <th scope="col">Linha</th>
                                    <th scope="col">Capacidade</th>
                                    <th scope="col">Ações</th>
                                </tr>
                            </thead>
                            <tbody id="tabelaDesativados">
                                ${renderizarLinhasDesativados(busesDesativadosFiltrados)}
                            </tbody>
                        </table>
                    </div>
                    `
                }
            </section>

            <!-- Seção 3: Gerenciamento da Frota Ativa -->
            <section class="gerenciar-frota">
                <h3>Frota Ativa (${busesFrotaFiltrados.length})</h3>
                <div class="busca-gerenciar">
                    <input type="search" id="busca-gerenciar" placeholder="Buscar por prefixo, linha ou ID..." value="${state.gerenciarBusca || ''}" autocomplete="off"/>
                    <button type="button" class="btn btn-limpar" id="btnLimparBuscaGerenciar">${state.gerenciarBusca ? '×' : ''}</button>
                </div>
                ${busesFrotaFiltrados.length === 0
                    ? `
                    <div class="empty-state">
                        <div class="empty-icon" aria-hidden="true">🚌</div>
                        <p>Nenhum ônibus ativo encontrado.</p>
                    </div>
                    `
                    : `
                    <div class="table-container">
                        <table class="ranking-table" role="table">
                            <thead>
                                <tr>
                                    <th scope="col">ID</th>
                                    <th scope="col">Prefixo</th>
                                    <th scope="col">Linha</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Passageiros</th>
                                    <th scope="col">Capacidade</th>
                                    <th scope="col">Ações</th>
                                </tr>
                            </thead>
                            <tbody id="tabelaFrotaGerenciar">
                                ${renderizarLinhasFrota(busesFrotaFiltrados)}
                            </tbody>
                        </table>
                    </div>
                    `
                }
            </section>
        </section>
    `;

    // Attach event listeners for cadastro form
    const formCadastro = document.getElementById('formCadastroOnibus');
    const inputLinhaCadastro = document.getElementById('cadastro-linha');
    const inputLinhaId = document.getElementById('cadastro-linha-id');
    const inputPrefixoCadastro = document.getElementById('cadastro-prefixo');
    const inputCapacidadeCadastro = document.getElementById('cadastro-capacidade');
    const msgDiv = document.getElementById('msgCadastro');
    const sugestoesContainer = document.getElementById('cadastro-linha-sugestoes');
    const linhaInfoTotal = document.getElementById('linha-info-total');

    if (formCadastro) {
        // Busca interativa de linha no cadastro
        let debounceLinhas = null;
        inputLinhaCadastro.addEventListener('input', async (e) => {
            const termo = e.target.value.trim();
            clearTimeout(debounceLinhas);
            debounceLinhas = setTimeout(async () => {
                if (!termo) {
                    sugestoesContainer.innerHTML = '';
                    sugestoesContainer.style.display = 'none';
                    inputLinhaId.value = '';
                    inputPrefixoCadastro.value = '';
                    linhaInfoTotal.textContent = '';
                    state.linhaSelecionada = null;
                    return;
                }
                try {
                    // Filtrar linhas locais já carregadas
                    const filtradas = state.linhas.filter(l =>
                        (l.codigo || '').toLowerCase().includes(termo.toLowerCase()) ||
                        (l.nome || '').toLowerCase().includes(termo.toLowerCase())
                    );
                    renderizarSugestoesLinhas(filtradas, termo);
                } catch (err) {
                    console.error('[Monitor] Erro ao filtrar linhas:', err);
                }
            }, 200);
        });

        // Clicar fora fecha sugestões
        document.addEventListener('click', (e) => {
            if (sugestoesContainer && !sugestoesContainer.contains(e.target) && e.target !== inputLinhaCadastro) {
                sugestoesContainer.innerHTML = '';
                sugestoesContainer.style.display = 'none';
            }
        });

        formCadastro.onsubmit = async (e) => {
            e.preventDefault();
            const linhaId = inputLinhaId ? inputLinhaId.value : '';
            const linhaNome = inputLinhaCadastro ? inputLinhaCadastro.value : '';
            const capacidade = inputCapacidadeCadastro ? parseInt(inputCapacidadeCadastro.value, 10) : 60;

            if (!linhaId || !linhaNome) {
                msgDiv.textContent = 'Selecione uma linha válida da lista.';
                msgDiv.className = 'msg-cadastro erro';
                return;
            }

            try {
                msgDiv.textContent = '';
                const onibus = await cadastrarOnibus(prefixoInputCadastro ? inputPrefixoCadastro.value : '', linhaNome, capacidade, linhaId ? parseInt(linhaId, 10) : null);
                msgDiv.textContent = 'Ônibus cadastrado com sucesso! Ele aparecerá na frota em breve.';
                msgDiv.className = 'msg-cadastro sucesso';
                formCadastro.reset();
                inputLinhaId.value = '';
                inputPrefixoCadastro.value = '';
                sugestoesContainer.innerHTML = '';
                sugestoesContainer.style.display = 'none';
                linhaInfoTotal.textContent = '';
                state.linhaSelecionada = null;
                // Refresh data after a short delay
                setTimeout(() => pollOnce(), 1000);
            } catch (err) {
                msgDiv.textContent = 'Erro ao cadastrar: ' + err.message;
                msgDiv.className = 'msg-cadastro erro';
            }
        };
    }

    // Attach event listeners for desativar buttons
    document.querySelectorAll('.btn-desativar').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const busId = parseInt(btn.dataset.busId);
            const busPrefixo = btn.dataset.busPrefixo;
            abrirModalDesativar(busId, busPrefixo);
        });
    });

    // Attach event listeners for deletar buttons (frota)
    document.querySelectorAll('.btn-deletar-frota').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const busId = parseInt(btn.dataset.busId);
            const busPrefixo = btn.dataset.busPrefixo;
            abrirModalDeletarPasso1(busId, busPrefixo);
        });
    });

    // Attach event listeners for reativar buttons (desativados)
    document.querySelectorAll('.btn-reativar').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const busId = parseInt(btn.dataset.busId);
            try {
                await reativarOnibusApi(busId);
                showToast('success', 'Reativado', 'Ônibus reativado com sucesso. Ele entrará na frota em breve.');
                setTimeout(() => pollOnce(), 1000);
            } catch (err) {
                showToast('error', 'Erro', 'Não foi possível reativar o ônibus: ' + err.message);
            }
        });
    });

    /**
     * Render sugestões de linha para o campo de busca do cadastro
     */
    function renderizarSugestoesLinhas(linhas, termo) {
        const container = document.getElementById('cadastro-linha-sugestoes');
        if (!container) return;

        if (!linhas || linhas.length === 0) {
            container.innerHTML = '<div class="sugestao-vazia">Nenhuma linha encontrada</div>';
            container.style.display = 'block';
            return;
        }

        container.innerHTML = linhas.map(linha => `
            <div class="sugestao-linha" data-linha-id="${linha.id}" data-linha-nome="${escapeHtml(linha.nome)}" data-linha-codigo="${escapeHtml(linha.codigo)}" data-linha-total="${linha.totalOnibus || 0}">
                <div class="sugestao-linha-info">
                    <strong>${escapeHtml(linha.codigo)}</strong> - ${escapeHtml(linha.nome)}
                </div>
                <div class="sugestao-linha-total">${linha.totalOnibus || 0} ônibus cadastrado(s)</div>
            </div>
        `).join('');

        container.style.display = 'block';

        container.querySelectorAll('.sugestao-linha').forEach(item => {
            item.addEventListener('click', () => {
                const linhaId = item.dataset.linhaId;
                const linhaNome = item.dataset.linhaNome;
                const linhaCodigo = item.dataset.linhaCodigo;
                const totalOnibus = parseInt(item.dataset.linhaTotal || '0', 10);

                const inputLinha = document.getElementById('cadastro-linha');
                const inputLinhaId = document.getElementById('cadastro-linha-id');
                const inputPrefixo = document.getElementById('cadastro-prefixo');
                const linhaInfo = document.getElementById('linha-info-total');

                if (inputLinha) inputLinha.value = linhaNome;
                if (inputLinhaId) inputLinhaId.value = linhaId;
                if (linhaInfo) linhaInfo.textContent = `Próximo número: N. ${totalOnibus + 1}`;

                // Calcular prefixo automático: <CODIGO_BASE> N. <X>
                let codigoBase = linhaCodigo || linhaNome;
                if (linhaNome && linhaNome.includes(' / ')) {
                    codigoBase = linhaNome.substring(0, linhaNome.indexOf(' / ')).trim();
                } else if (linhaNome && linhaNome.includes('/')) {
                    codigoBase = linhaNome.substring(0, linhaNome.indexOf('/')).trim();
                }
                const prefixoCalculado = codigoBase + ' N. ' + (totalOnibus + 1);
                if (inputPrefixo) inputPrefixo.value = prefixoCalculado;

                state.linhaSelecionada = { id: linhaId, nome: linhaNome, codigo: linhaCodigo, totalOnibus };

                container.innerHTML = '';
                container.style.display = 'none';
            });
        });
    }

    // Attach event listeners for deletar buttons (desativados)
    document.querySelectorAll('.btn-deletar-desativado').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const busId = parseInt(btn.dataset.busId);
            const busPrefixo = btn.dataset.busPrefixo;
            abrirModalDeletarPasso1(busId, busPrefixo);
        });
    });

    // Search input
    const inputBuscaGerenciar = document.getElementById('busca-gerenciar');
    if (inputBuscaGerenciar) {
        inputBuscaGerenciar.oninput = (e) => {
            state.gerenciarBusca = e.target.value;
            const btnLimpar = document.getElementById('btnLimparBuscaGerenciar');
            if (btnLimpar) {
                btnLimpar.textContent = state.gerenciarBusca ? '×' : '';
            }
            renderGerenciarView();
        };
    }

    const btnLimpar = document.getElementById('btnLimparBuscaGerenciar');
    if (btnLimpar) {
        btnLimpar.onclick = () => {
            state.gerenciarBusca = '';
            inputBuscaGerenciar.value = '';
            btnLimpar.textContent = '';
            renderGerenciarView();
        };
    }
}

/**
 * Render rows for desativados table
 */
function renderizarLinhasDesativados(buses) {
    return buses.map(bus => {
        return `
            <tr>
                <td class="rank-id">#${bus.id}</td>
                <td>${escapeHtml(bus.prefixo)}</td>
                <td>${escapeHtml(bus.linha)}</td>
                <td>${bus.capacidadeMaxima}</td>
                <td>
                    <button class="btn btn-small btn-reativar" data-bus-id="${bus.id}">Reativar</button>
                    <button class="btn btn-small btn-deletar-desativado" data-bus-id="${bus.id}" data-bus-prefixo="${escapeHtml(bus.prefixo)}">Deletar</button>
                </td>
            </tr>
        `;
    }).join('');
}

/**
 * Render rows for active fleet management table
 */
function renderizarLinhasFrota(buses) {
    return buses.map(bus => {
        const percent = calculateOccupancy(bus.passageirosAtuais, bus.capacidadeMaxima);
        const statusClass = getStatusClass(bus.status);
        const statusText = getStatusText(bus.status);
        return `
            <tr>
                <td class="rank-id">#${bus.id}</td>
                <td>${escapeHtml(bus.prefixo)}</td>
                <td>${escapeHtml(bus.linha)}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>${bus.passageirosAtuais}</td>
                <td>${bus.capacidadeMaxima}</td>
                <td>
                    <button class="btn btn-small btn-desativar" data-bus-id="${bus.id}" data-bus-prefixo="${escapeHtml(bus.prefixo)}">Desativar</button>
                    <button class="btn btn-small btn-deletar-frota" data-bus-id="${bus.id}" data-bus-prefixo="${escapeHtml(bus.prefixo)}">Deletar</button>
                </td>
            </tr>
        `;
    }).join('');
}

/**
 * Open simple confirmation modal for desativar
 */
function abrirModalDesativar(busId, busPrefixo) {
    const modal = document.getElementById('modal-confirmar-desativar');
    const nomeSpan = document.getElementById('nomeOnibusDesativar');
    const idSpan = document.getElementById('idOnibusDesativar');
    const btnConfirmar = document.getElementById('btnConfirmarDesativar');

    if (nomeSpan) nomeSpan.textContent = busPrefixo;
    if (idSpan) idSpan.textContent = busId;
    if (modal) modal.style.display = 'flex';

    // Store busId in button for confirmation
    if (btnConfirmar) {
        btnConfirmar.onclick = async () => {
            fecharModalDesativar();
            try {
                await desativarOnibusApi(busId);
                showToast('success', 'Desativado', 'Ônibus desativado com sucesso. Ele saiu da operação.');
                setTimeout(() => pollOnce(), 1000);
            } catch (err) {
                showToast('error', 'Erro', 'Não foi possível desativar: ' + err.message);
            }
        };
    }
}

function fecharModalDesativar() {
    const modal = document.getElementById('modal-confirmar-desativar');
    if (modal) modal.style.display = 'none';
}

/**
 * Open delete confirmation - Step 1
 */
function abrirModalDeletarPasso1(busId, busPrefixo) {
    const modal = document.getElementById('modal-confirmar-deletar');
    const nomeSpan = document.getElementById('nomeOnibusDeletar1');
    const idSpan = document.getElementById('idOnibusDeletar1');
    const btnConfirmar = document.getElementById('btnConfirmarDeletar1');

    if (nomeSpan) nomeSpan.textContent = busPrefixo;
    if (idSpan) idSpan.textContent = busId;
    if (modal) modal.style.display = 'flex';

    if (btnConfirmar) {
        btnConfirmar.onclick = () => {
            fecharModalDeletar1();
            abrirModalDeletarPasso2(busId, busPrefixo);
        };
    }
}

function fecharModalDeletar1() {
    const modal = document.getElementById('modal-confirmar-deletar');
    if (modal) modal.style.display = 'none';
}

/**
 * Open delete confirmation - Step 2 (security confirmation)
 */
function abrirModalDeletarPasso2(busId, busPrefixo) {
    const modal = document.getElementById('modal-confirmar-deletar2');
    const nomeSpan = document.getElementById('nomeOnibusDeletar2');
    const idSpan = document.getElementById('idOnibusDeletar2');
    const inputPrefixo = document.getElementById('inputConfirmarPrefixo');
    const btnConfirmar = document.getElementById('btnConfirmarDeletar2');
    const msgErro = document.getElementById('msgErroPrefixo');

    if (nomeSpan) nomeSpan.textContent = busPrefixo;
    if (idSpan) idSpan.textContent = busId;
    if (inputPrefixo) inputPrefixo.value = '';
    if (msgErro) msgErro.style.display = 'none';
    if (btnConfirmar) btnConfirmar.disabled = true;
    if (modal) modal.style.display = 'flex';

    if (inputPrefixo) {
        inputPrefixo.oninput = () => {
            const valido = inputPrefixo.value.trim() === busPrefixo;
            if (btnConfirmar) btnConfirmar.disabled = !valido;
            if (msgErro) msgErro.style.display = !valido && inputPrefixo.value.length > 0 ? 'block' : 'none';
        };
    }

    if (btnConfirmar) {
        btnConfirmar.onclick = async () => {
            fecharModalDeletar2();
            try {
                await deletarOnibusApi(busId);
                showToast('success', 'Excluído', 'Ônibus excluído definitivamente.');
                setTimeout(() => pollOnce(), 1000);
            } catch (err) {
                showToast('error', 'Erro', 'Não foi possível excluir: ' + err.message);
            }
        };
    }
}

function fecharModalDeletar2() {
    const modal = document.getElementById('modal-confirmar-deletar2');
    if (modal) modal.style.display = 'none';
}

// Close modals when clicking outside
document.addEventListener('click', (e) => {
    const modalDesativar = document.getElementById('modal-confirmar-desativar');
    const modalDeletar1 = document.getElementById('modal-confirmar-deletar');
    const modalDeletar2 = document.getElementById('modal-confirmar-deletar2');

    if (modalDesativar && e.target === modalDesativar) fecharModalDesativar();
    if (modalDeletar1 && e.target === modalDeletar1) fecharModalDeletar1();
    if (modalDeletar2 && e.target === modalDeletar2) fecharModalDeletar2();
});

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

window.MonitorCatraca = {
    state,
    pollOnce,
    showToast,
    switchView,
    goHome,
    CONFIG
};
