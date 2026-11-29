package dev.athos.monitor_catraca.service;

import dev.athos.monitor_catraca.model.HistoricoDanoSuperlotacao;
import dev.athos.monitor_catraca.model.Onibus;
import dev.athos.monitor_catraca.model.Parada;
import dev.athos.monitor_catraca.model.StatusOnibus;
import dev.athos.monitor_catraca.repository.HistoricoDanoSuperlotacaoRepository;
import dev.athos.monitor_catraca.repository.OnibusRepository;
import dev.athos.monitor_catraca.repository.ParadaRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Service
public class TransporteService {

    private final OnibusRepository onibusRepository;
    private final ParadaRepository paradaRepository;
    private final HistoricoDanoSuperlotacaoRepository historicoDanoRepository;

    public TransporteService(OnibusRepository onibusRepository,
                             ParadaRepository paradaRepository,
                             HistoricoDanoSuperlotacaoRepository historicoDanoRepository) {
        this.onibusRepository = onibusRepository;
        this.paradaRepository = paradaRepository;
        this.historicoDanoRepository = historicoDanoRepository;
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

        // Verificar se vai atingir superlotação (2x capacidade)
        if (novaLotacao >= capacidadeMaximaComSuperlotacao) {
            novaLotacao = capacidadeMaximaComSuperlotacao;
            onibus.setPassageirosAtuais(novaLotacao);
            onibusRepository.save(onibus);
            
            // Registrar dano por superlotação
            registrarDanoSuperlotacao(onibus);
            
            // Colocar em reparo e desembarcar todos
            colocarEmReparo(onibus);
            
            return onibusRepository.save(onibus);
        }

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
        
        // Avançar para próxima parada se houver desembarque
        avancarParada(onibus);
        
        return onibusRepository.save(onibus);
    }

    private void avancarParada(Onibus onibus) {
        if (onibus.getParadas() != null && !onibus.getParadas().isEmpty()) {
            Parada proxima = onibus.getProximaParada();
            if (proxima != null) {
                onibus.setParadaAtual(proxima);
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
        // Parada atual volta para a primeira
        if (onibus.getParadas() != null && !onibus.getParadas().isEmpty()) {
            onibus.setParadaAtual(onibus.getParadas().get(0));
        }
    }

    @Transactional
    public Onibus iniciarOnibus(Long id) {
        Onibus onibus = onibusRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Ônibus não encontrado com ID: " + id));

        if (!onibus.isAguardandoInicio()) {
            throw new IllegalStateException("Ônibus não está aguardando início. Status atual: " + onibus.getStatus().getDescricao());
        }

        // Verificar limite de ônibus ativos na empresa
        if (onibus.getEmpresa() != null) {
            long ativos = contarAtivosPorEmpresa(onibus.getEmpresa().getId());
            if (ativos >= onibus.getEmpresa().getLimiteOnibusAtivos()) {
                throw new IllegalStateException("Limite de ônibus ativos atingido para esta empresa (máx: " + onibus.getEmpresa().getLimiteOnibusAtivos() + ")");
            }
        }

        onibus.setStatus(StatusOnibus.EM_OPERACAO);
        onibus.setMinutosEmOperacao(0);
        onibus.setTotalPassageirosMinuto(BigDecimal.ZERO);
        
        // Definir primeira parada como atual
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