package dev.athos.monitor_catraca.service;

import dev.athos.monitor_catraca.model.HistoricoDanoSuperlotacao;
import dev.athos.monitor_catraca.model.Linha;
import dev.athos.monitor_catraca.model.Onibus;
import dev.athos.monitor_catraca.model.Parada;
import dev.athos.monitor_catraca.model.StatusOnibus;
import dev.athos.monitor_catraca.repository.HistoricoDanoSuperlotacaoRepository;
import dev.athos.monitor_catraca.repository.LinhaRepository;
import dev.athos.monitor_catraca.repository.OnibusRepository;
import dev.athos.monitor_catraca.repository.ParadaRepository;
import jakarta.persistence.EntityNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class TransporteService {

    private static final Logger log = LoggerFactory.getLogger(TransporteService.class);

    private final OnibusRepository onibusRepository;
    private final ParadaRepository paradaRepository;
    private final HistoricoDanoSuperlotacaoRepository historicoDanoRepository;
    private final LinhaRepository linhaRepository;

    public TransporteService(OnibusRepository onibusRepository,
                             ParadaRepository paradaRepository,
                             HistoricoDanoSuperlotacaoRepository historicoDanoRepository,
                             LinhaRepository linhaRepository) {
        this.onibusRepository = onibusRepository;
        this.paradaRepository = paradaRepository;
        this.historicoDanoRepository = historicoDanoRepository;
        this.linhaRepository = linhaRepository;
    }

    @Transactional(readOnly = true)
    public List<Onibus> listarTodos() {
        return onibusRepository.findAllWithParadaAtualByOrderByPrefixoAsc();
    }

    @Transactional(readOnly = true)
    public List<Onibus> listarPorEmpresa(Long empresaId) {
        return onibusRepository.findByEmpresaId(empresaId);
    }

    @Transactional(readOnly = true)
    public List<Onibus> listarPorEmpresaEStatus(Long empresaId, StatusOnibus status) {
        return onibusRepository.findByEmpresaIdAndStatus(empresaId, status);
    }

    @Transactional(readOnly = true)
    public long contarAtivosPorEmpresa(Long empresaId) {
        return onibusRepository.countByEmpresaIdAndStatus(empresaId, StatusOnibus.EM_OPERACAO);
    }

    @Transactional(readOnly = true)
    public long contarTotalPorEmpresa(Long empresaId) {
        return onibusRepository.countByEmpresaId(empresaId);
    }

    @Transactional(readOnly = true)
    public long contarAtivosGlobal() {
        return onibusRepository.countByStatus(StatusOnibus.EM_OPERACAO);
    }

    @Transactional
    public Onibus registrarEmbarque(Long id, int quantidade) {
        if (quantidade < 0) {
            throw new IllegalArgumentException("A quantidade de passageiros para embarque não pode ser negativa");
        }

        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        if (!onibus.isEmOperacao()) {
            throw new IllegalStateException("Ônibus não está em operação. Status atual: " + onibus.getStatus().getDescricao());
        }

        int capacidadeMaximaComSuperlotacao = onibus.getCapacidadeMaxima() * 2;
        int novaLotacao = onibus.getPassageirosAtuais() + quantidade;

        // Verificar se vai atingir superlotação (2x capacidade = 120 para capacidade 60)
        final boolean vaiFicarSuperlotado = novaLotacao >= capacidadeMaximaComSuperlotacao;

        if (vaiFicarSuperlotado) {
            novaLotacao = capacidadeMaximaComSuperlotacao;
            onibus.setPassageirosAtuais(novaLotacao);

            // Incrementar contador de paradas consecutivas com superlotação
            onibus.incrementarParadasConsecutivasSuperlotacao();

            // Verificar se atingiu 3 paradas consecutivas com superlotação (120 passageiros)
            if (onibus.getParadasConsecutivasSuperlotacao() >= 3) {
                onibus.setPassageirosAtuais(capacidadeMaximaComSuperlotacao);

                // Registrar dano por superlotação
                registrarDanoSuperlotacao(onibus);

                // Colocar em reparo e desembarcar todos
                colocarEmReparo(onibus);

                // O retorno automático será feito pelo scheduler @Scheduled (a cada 30s)
                // O verificador periódico vai detectar ônibus em reparo há 30s+ e reparar automaticamente

                return onibusRepository.save(onibus);
            }

            onibus.setPassageirosAtuais(capacidadeMaximaComSuperlotacao);
            onibusRepository.save(onibus);

            return onibusRepository.save(onibus);
        }

        // Se não vai ficar superlotado, resetar contador de paradas consecutivas
        onibus.resetarParadasConsecutivasSuperlotacao();

        onibus.setPassageirosAtuais(novaLotacao);

        // Avançar para próxima parada se houver embarque
        avancarParada(onibus);

        return onibusRepository.save(onibus);
    }

    @Transactional
    public Onibus registrarDesembarque(Long id, int quantidade) {
        if (quantidade < 0) {
            throw new IllegalArgumentException("A quantidade de passageiros para desembarque não pode ser negativa");
        }

        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        if (!onibus.isEmOperacao()) {
            throw new IllegalStateException("Ônibus não está em operação. Status atual: " + onibus.getStatus().getDescricao());
        }

        int novaLotacao = Math.max(0, onibus.getPassageirosAtuais() - quantidade);
        onibus.setPassageirosAtuais(novaLotacao);

        // Se passageiros saíram e não está mais superlotado, resetar contador
        if (onibus.getPassageirosAtuais() < onibus.getCapacidadeMaxima()) {
            onibus.resetarParadasConsecutivasSuperlotacao();
        }

        // Avançar para próxima parada se houver desembarque
        avancarParada(onibus);

        return onibusRepository.save(onibus);
    }

    private void avancarParada(Onibus onibus) {
        if (onibus.getParadas() != null && !onibus.getParadas().isEmpty()) {
            Parada proxima = onibus.getProximaParada();
            if (proxima != null) {
                onibus.setParadaAtual(proxima);
            } else {
                // Chegou na última parada - desembarcar todos os passageiros
                if (onibus.getPassageirosAtuais() > 0) {
                    onibus.setPassageirosAtuais(0);
                    log.info("Ônibus {} chegou na última parada ({}). Todos os passageiros desembarcaram.", 
                            onibus.getPrefixo(), onibus.getParadaAtual().getNome());
                }
            }
        }
    }

    private void registrarDanoSuperlotacao(Onibus onibus) {
        HistoricoDanoSuperlotacao historico = new HistoricoDanoSuperlotacao(
                onibus,
                onibus.getPassageirosAtuais(),
                onibus.getCapacidadeMaxima()
        );
        onibus.adicionarHistoricoDano(historico);
        onibus.incrementarContadorDanos();
        historicoDanoRepository.save(historico);
    }

    private void colocarEmReparo(Onibus onibus) {
        onibus.setStatus(StatusOnibus.EM_REPARO);
        onibus.setPassageirosAtuais(0);
        onibus.resetarParadasConsecutivasSuperlotacao();
        onibus.iniciarContagemReparo(); // Inicia timestamp de reparo
        // Parada atual volta para a primeira
        if (onibus.getParadas() != null && !onibus.getParadas().isEmpty()) {
            onibus.setParadaAtual(onibus.getParadas().get(0));
        }
    }

    /**
     * Verificador periódico de ônibus em reparo - executa a cada 30 segundos
     * Substitui o timer individual anterior por um verificador centralizado
     */
    @Scheduled(fixedRate = 30000) // 30 segundos
    @Transactional
    public void verificarOnibusEmReparo() {
        log.debug("Executando verificação periódica de ônibus em reparo...");
        
        List<Onibus> onibusEmReparo = onibusRepository.findByStatus(StatusOnibus.EM_REPARO);
        
        if (onibusEmReparo.isEmpty()) {
            log.debug("Nenhum ônibus em reparo no momento.");
            return;
        }
        
        log.info("Encontrados {} ônibus em reparo. Verificando se devem retornar ao serviço...", onibusEmReparo.size());
        
        for (Onibus onibus : onibusEmReparo) {
            try {
                // Verificar se o ônibus já tem tempo suficiente em reparo (30 segundos)
                Integer tempoEmReparo = onibus.getTempoEmReparoSegundos();
                if (tempoEmReparo != null && tempoEmReparo >= 30) {
                    log.info("Ônibus {} está em reparo há {} segundos. Retornando ao serviço...", 
                            onibus.getPrefixo(), tempoEmReparo);
                    repararOnibus(onibus.getId());
                } else {
                    log.debug("Ônibus {} está em reparo há {} segundos. Aguardando completar 30 segundos.", 
                            onibus.getPrefixo(), tempoEmReparo != null ? tempoEmReparo : 0);
                }
            } catch (Exception e) {
                log.error("Erro ao processar ônibus {} em reparo: {}", onibus.getPrefixo(), e.getMessage(), e);
            }
        }
    }

    @Transactional
    public Onibus iniciarOnibus(Long id) {
        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        if (!onibus.isAguardandoInicio()) {
            throw new IllegalStateException("Ônibus não está aguardando início. Status atual: " + onibus.getStatus().getDescricao());
        }

        // Usar empresa padrão única (sem limite por empresa)
        long ativos = contarAtivosGlobal();
        if (ativos >= 200) { // Limite global de 200 ônibus
            throw new IllegalStateException("Limite global de ônibus ativos atingido (máx: 200)");
        }

        onibus.setStatus(StatusOnibus.EM_OPERACAO);
        onibus.setMinutosEmOperacao(0);
        onibus.setTotalPassageirosMinuto(BigDecimal.ZERO);

        // Definir primeira parada da lista como atual
        if (onibus.getParadas() != null && !onibus.getParadas().isEmpty()) {
            onibus.setParadaAtual(onibus.getParadas().get(0));
        }

        return onibusRepository.save(onibus);
    }

    @Transactional
    public Onibus colocarEmManutencao(Long id) {
        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        onibus.setStatus(StatusOnibus.MANUTENCAO);
        onibus.setPassageirosAtuais(0);

        return onibusRepository.save(onibus);
    }

    @Transactional
    public Onibus retornarDaManutencao(Long id) {
        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        if (onibus.getStatus() != StatusOnibus.MANUTENCAO && onibus.getStatus() != StatusOnibus.EM_REPARO) {
            throw new IllegalStateException("Ônibus não está em manutenção ou reparo");
        }

        onibus.setStatus(StatusOnibus.AGUARDANDO_INICIO);
        onibus.setPassageirosAtuais(0);

        return onibusRepository.save(onibus);
    }

    @Transactional
    public Onibus repararOnibus(Long id) {
        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        if (onibus.getStatus() != StatusOnibus.EM_REPARO) {
            throw new IllegalStateException("Ônibus não está em reparo");
        }

        onibus.setStatus(StatusOnibus.AGUARDANDO_INICIO);
        onibus.setPassageirosAtuais(0);
        onibus.resetarTempoEmReparo(); // Reseta tempo e timestamp de reparo

        // Voltar para primeira parada
        if (onibus.getParadas() != null && !onibus.getParadas().isEmpty()) {
            onibus.setParadaAtual(onibus.getParadas().get(0));
        }

        return onibusRepository.save(onibus);
    }

    @Transactional(readOnly = true)
    public Optional<Onibus> buscarPorId(Long id) {
        return onibusRepository.findById(id);
    }

    @Transactional
    public Onibus salvar(Onibus onibus) {
        return onibusRepository.save(onibus);
    }

    // ===== GERENCIAMENTO DE ÔNIBUS (CADASTRAR, DESATIVAR, REATIVAR, DELETAR) =====

    /**
     * Cadastra um novo ônibus no sistema.
     * O ônibus entra no estado AGUARDANDO_INICIO, sendo capturado pelo simulador
     * para entrar em operação automaticamente.
     * O sufixo N. X é calculado automaticamente: X = quantidade de ônibus na linha + 1.
     */
    @Transactional
    public Onibus cadastrarOnibus(String prefixo, String linha, Integer capacidadeMaxima, Long linhaId) {
        if (prefixo == null || prefixo.trim().isEmpty()) {
            throw new IllegalArgumentException("O prefixo do ônibus é obrigatório.");
        }
        if (linha == null || linha.trim().isEmpty()) {
            throw new IllegalArgumentException("A linha/rota do ônibus é obrigatória.");
        }
        if (capacidadeMaxima == null || capacidadeMaxima <= 0) {
            throw new IllegalArgumentException("A capacidade máxima deve ser maior que zero.");
        }

        // Validar prefixo único
        if (onibusRepository.findByPrefixo(prefixo.trim()).isPresent()) {
            throw new IllegalArgumentException("Já existe um ônibus com o prefixo '" + prefixo.trim() + "'.");
        }

        // Buscar a linha objeto se linhaId foi fornecido
        Linha linhaObj = null;
        if (linhaId != null) {
            linhaObj = linhaRepository.findById(linhaId)
                    .orElseThrow(() -> new IllegalArgumentException("Linha não encontrada com ID: " + linhaId));
            // Usar o nome da linha do banco
            linha = linhaObj.getNome();
        }

        // Calcular N. X: quantidade de ônibus já cadastrados nesta linha + 1
        long totalNaLinha = onibusRepository.countByLinha(linha.trim());
        int numeroSequencial = (int) (totalNaLinha + 1);

        // Gerar prefixo completo no padrão: <CODIGO_BASE> N. <X>
        // O código base é extraído do campo linha (parte antes de " /" ou tudo se não houver "/")
        String codigoBase = linha.trim();
        if (linha.contains(" / ")) {
            codigoBase = linha.substring(0, linha.indexOf(" / ")).trim();
        } else if (linha.contains("/")) {
            codigoBase = linha.substring(0, linha.indexOf("/")).trim();
        }
        String prefixoCompleto = codigoBase + " N. " + numeroSequencial;

        // Validar se o prefixo gerado já existe (segurança extra)
        if (onibusRepository.findByPrefixo(prefixoCompleto).isPresent()) {
            throw new IllegalArgumentException("Já existe um ônibus com o prefixo gerado '" + prefixoCompleto + "'.");
        }

        Onibus novoOnibus = new Onibus(prefixoCompleto, linha.trim(), capacidadeMaxima, 0);
        novoOnibus.setStatus(StatusOnibus.AGUARDANDO_INICIO);
        novoOnibus.setNumeroOrdemLinha(numeroSequencial);
        if (linhaObj != null) {
            novoOnibus.setLinhaObj(linhaObj);
        }

        return onibusRepository.save(novoOnibus);
    }

    /**
     * Conta a quantidade de ônibus vinculados a uma linha (usado para cálculo de N. X).
     */
    @Transactional(readOnly = true)
    public long contarOnibusPorLinha(String linha) {
        return onibusRepository.countByLinha(linha);
    }

    /**
     * Desativa um ônibus, alterando seu status para DESATIVADO e zerando passageiros.
     * Um ônibus desativado não é inicializado nem processado pelos simuladores.
     */
    @Transactional
    public Onibus desativarOnibus(Long id) {
        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        if (onibus.isDesativado()) {
            throw new IllegalStateException("O ônibus " + onibus.getPrefixo() + " já está desativado.");
        }

        onibus.setStatus(StatusOnibus.DESATIVADO);
        onibus.setPassageirosAtuais(0);

        return onibusRepository.save(onibus);
    }

    /**
     * Reativa um ônibus desativado, retornando ao estado AGUARDANDO_INICIO
     * para que seja capturado pelo simulador de inicialização.
     */
    @Transactional
    public Onibus reativarOnibus(Long id) {
        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        if (!onibus.isDesativado()) {
            throw new IllegalStateException("O ônibus " + onibus.getPrefixo() + " não está desativado.");
        }

        onibus.setStatus(StatusOnibus.AGUARDANDO_INICIO);
        onibus.setPassageirosAtuais(0);

        return onibusRepository.save(onibus);
    }

    /**
     * Deleta definitivamente um ônibus, removendo em cascata todas as entidades filhas
     * (paradas, históricos de dano, estatísticas de trajeto, etc.).
     */
    @Transactional
    public void deletarOnibus(Long id) {
        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        onibusRepository.delete(onibus);
    }

    /**
     * Retorna todos os ônibus DESATIVADO.
     */
    @Transactional(readOnly = true)
    public List<Onibus> listarDesativados() {
        return onibusRepository.findByStatus(StatusOnibus.DESATIVADO);
    }

    /**
     * Retorna todos os ônibus NÃO desativados (para exibição na frota ativa).
     */
    @Transactional(readOnly = true)
    public List<Onibus> listarAtivosNaoDesativados() {
        return onibusRepository.findByStatusNot(StatusOnibus.DESATIVADO);
    }

    @Transactional(readOnly = true)
    public List<Onibus> buscarRankingPorDanos(Long empresaId) {
        return onibusRepository.findByEmpresaOrderByDanosDesc(empresaId);
    }

    @Transactional(readOnly = true)
    public List<Onibus> buscarRankingPorPassageirosMinuto(Long empresaId) {
        return onibusRepository.findByEmpresaOrderByPassageirosMinutoDesc(empresaId);
    }

    @Transactional(readOnly = true)
    public List<Onibus> buscarRankingAlfabetico(Long empresaId) {
        return onibusRepository.findByEmpresaOrderByPrefixoAsc(empresaId);
    }

    @Transactional(readOnly = true)
    public List<Onibus> buscarRankingPorId(Long empresaId) {
        return onibusRepository.findByEmpresaOrderByIdAsc(empresaId);
    }

    @Transactional(readOnly = true)
    public List<Onibus> buscarRankingPorParadas(Long empresaId) {
        return onibusRepository.findByEmpresaOrderByParadasDesc(empresaId);
    }
}