package dev.athos.monitor_catraca.job;

import dev.athos.monitor_catraca.model.Onibus;
import dev.athos.monitor_catraca.model.StatusOnibus;
import dev.athos.monitor_catraca.service.TransporteService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.stream.Collectors;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class SimuladorSensorJob {

    private static final Logger log = LoggerFactory.getLogger(SimuladorSensorJob.class);
    private final TransporteService transporteService;
    private final Random random = new Random();

    @Value("${simulacao.tick.rate:5000}")
    private long tickRate;

    // Controle de inicialização escalonada
    private final List<Onibus> onibusAguardandoInicio = new ArrayList<>();
    private final AtomicInteger indiceInicializacao = new AtomicInteger(0);
    private volatile boolean inicializacaoCompleta = false;

    // Controle de partida coordenada: mapa linha -> ônibus N.1 que já saiu
    private final ConcurrentHashMap<String, Onibus> primeiroOnibusQuePartiu = new ConcurrentHashMap<>();

    public SimuladorSensorJob(TransporteService transporteService) {
        this.transporteService = transporteService;
    }

    // A cada tick (3s por padrão): iniciar próximo ônibus aguardando (sequência de inicialização)
    @Scheduled(fixedRateString = "${simulacao.tick.rate:5000}")
    public void iniciarProximoOnibus() {
        if (inicializacaoCompleta) {
            return;
        }

        sincronizarOnibusAguardando();

        if (onibusAguardandoInicio.isEmpty()) {
            inicializacaoCompleta = true;
            log.info("Todos os ônibus foram iniciados. Inicialização completa.");
            return;
        }

        int idx = indiceInicializacao.getAndIncrement();
        if (idx >= onibusAguardandoInicio.size()) {
            inicializacaoCompleta = true;
            return;
        }

        Onibus onibus = onibusAguardandoInicio.get(idx);
        
        // LÓGICA DE PARTIDA COORDENADA:
        // - Ônibus N. 1 (primeiro da linha) sai imediatamente
        // - Ônibus N. 2 (segundo da linha) espera o N. 1 chegar na parada do meio
        if (onibus.isSegundoOnibusDaLinha()) {
            String linhaKey = onibus.getLinha(); // Usar linha como chave
            Onibus primeiroOnibus = primeiroOnibusQuePartiu.get(linhaKey);
            
            if (primeiroOnibus == null) {
                // Ônibus N.1 ainda não partiu, recolocar no final da fila
                log.debug("[AGUARDANDO] Ônibus {} (N.2) aguardando ônibus N.1 da linha {} partir primeiro", 
                        onibus.getPrefixo(), onibus.getLinha());
                onibusAguardandoInicio.add(onibus); // Recolocar no final
                indiceInicializacao.decrementAndGet(); // Compensar o incremento
                return;
            }
            
            // Verificar se o ônibus N.1 já chegou na parada do meio
            if (!primeiroOnibus.jaPassouPelaParadaDoMeio()) {
                log.debug("[AGUARDANDO] Ônibus {} (N.2) aguardando ônibus {} (N.1) chegar na parada do meio da linha {}", 
                        onibus.getPrefixo(), primeiroOnibus.getPrefixo(), onibus.getLinha());
                onibusAguardandoInicio.add(onibus); // Recolocar no final
                indiceInicializacao.decrementAndGet(); // Compensar o incremento
                return;
            }
            
            // Ônibus N.1 já passou da parada do meio, pode sair
            log.info("[PARTIDA COORDENADA] Ônibus {} (N.2) autorizado a sair - ônibus {} (N.1) já está na parada {} da linha {}", 
                    onibus.getPrefixo(), primeiroOnibus.getPrefixo(), 
                    primeiroOnibus.getParadaDoMeio() != null ? primeiroOnibus.getParadaDoMeio().getNome() : "do meio",
                    onibus.getLinha());
        }

        try {
            Onibus iniciado = transporteService.iniciarOnibus(onibus.getId());
            
            // Se for ônibus N.1, registrar que partiu para permitir saída do N.2
            if (iniciado.isPrimeiroOnibusDaLinha()) {
                primeiroOnibusQuePartiu.put(iniciado.getLinha(), iniciado);
                log.info("[PRIMEIRO DA LINHA] Ônibus {} (N.1) partiu - ônibus N.2 da linha {} agora aguarda parada do meio", 
                        iniciado.getPrefixo(), iniciado.getLinha());
            }
            
            log.info("[INÍCIO] Ônibus #{} ({}) entrou em operação. Parada atual: {}",
                    iniciado.getPrefixo(), iniciado.getLinha(),
                    iniciado.getParadaAtual() != null ? iniciado.getParadaAtual().getNome() : "N/A");
        } catch (Exception e) {
            log.warn("Erro ao iniciar ônibus {}: {}", onibus.getPrefixo(), e.getMessage());
        }
    }

    private void sincronizarOnibusAguardando() {
        List<Onibus> todos = transporteService.listarTodos();
        List<Onibus> aguardando = todos.stream()
                .filter(o -> o.getStatus() == StatusOnibus.AGUARDANDO_INICIO)
                .collect(Collectors.toCollection(ArrayList::new));

        if (aguardando.size() != onibusAguardandoInicio.size()) {
            // Reembaralhar a lista quando houver mudanças
            Collections.shuffle(aguardando, random);
            onibusAguardandoInicio.clear();
            onibusAguardandoInicio.addAll(aguardando);
            indiceInicializacao.set(0);
        }
    }

    // A cada tick: simular embarque em ônibus EM_OPERACAO
    @Scheduled(fixedRateString = "${simulacao.tick.rate:5000}")
    public void simularCatracaEmbarque() {
        List<Onibus> emOperacao = transporteService.listarTodos().stream()
                .filter(o -> o.getStatus() == StatusOnibus.EM_OPERACAO)
                .toList();

        if (emOperacao.isEmpty()) {
            return;
        }

        Onibus onibus = emOperacao.get(random.nextInt(emOperacao.size()));
        int quantidade = random.nextInt(16); // 0 a 15 passageiros

        try {
            Onibus atualizado = transporteService.registrarEmbarque(onibus.getId(), quantidade);
            String paradaInfo = atualizado.getParadaAtual() != null ? atualizado.getParadaAtual().getNome() : "N/A";
            log.info("[EMBARQUE] #{}: +{} passageiros | Total: {}/{} | Parada: {} | Status: {}",
                    atualizado.getPrefixo(), quantidade,
                    atualizado.getPassageirosAtuais(), atualizado.getCapacidadeMaxima(),
                    paradaInfo, atualizado.getStatus().getDescricao());
        } catch (IllegalStateException e) {
            // Ônibus pode ter ido para reparo durante o embarque
            log.info("[EVENTO] {}", e.getMessage());
        } catch (Exception e) {
            log.warn("Erro ao simular embarque no ônibus {}: {}", onibus.getPrefixo(), e.getMessage());
        }
    }

    // A cada tick (desfasado meio tick): simular desembarque
    @Scheduled(fixedRateString = "${simulacao.tick.rate:5000}", initialDelayString = "${simulacao.tick.rate:5000}")
    public void simularSensorSaidaDesembarque() {
        List<Onibus> emOperacao = transporteService.listarTodos().stream()
                .filter(o -> o.getStatus() == StatusOnibus.EM_OPERACAO)
                .filter(o -> o.getPassageirosAtuais() > 0)
                .toList();

        if (emOperacao.isEmpty()) {
            return;
        }

        Onibus onibus = emOperacao.get(random.nextInt(emOperacao.size()));
        int quantidade = random.nextInt(16); // 0 a 15 passageiros

        try {
            Onibus atualizado = transporteService.registrarDesembarque(onibus.getId(), quantidade);
            String paradaInfo = atualizado.getParadaAtual() != null ? atualizado.getParadaAtual().getNome() : "N/A";
            log.info("[DESEMBARQUE] #{}: -{} passageiros | Total: {}/{} | Parada: {} | Status: {}",
                    atualizado.getPrefixo(), quantidade,
                    atualizado.getPassageirosAtuais(), atualizado.getCapacidadeMaxima(),
                    paradaInfo, atualizado.getStatus().getDescricao());
        } catch (Exception e) {
            log.warn("Erro ao simular desembarque no ônibus {}: {}", onibus.getPrefixo(), e.getMessage());
        }
    }

    // A cada minuto: atualizar estatísticas de passageiros por minuto
    @Scheduled(fixedRate = 60000)
    public void atualizarEstatisticasMinuto() {
        List<Onibus> emOperacao = transporteService.listarTodos().stream()
                .filter(o -> o.getStatus() == StatusOnibus.EM_OPERACAO)
                .toList();

        for (Onibus onibus : emOperacao) {
            try {
                onibus.incrementarMinutosEmOperacao();
                
                // Calcular média de passageiros por minuto usando BigDecimal
                BigDecimal passageirosAtuais = BigDecimal.valueOf(onibus.getPassageirosAtuais());
                int minutos = onibus.getMinutosEmOperacao();
                
                if (minutos > 0) {
                    BigDecimal mediaAnterior = onibus.getTotalPassageirosMinuto() != null ? onibus.getTotalPassageirosMinuto() : BigDecimal.ZERO;
                    BigDecimal novaMedia = mediaAnterior
                            .multiply(BigDecimal.valueOf(minutos - 1))
                            .add(passageirosAtuais)
                            .divide(BigDecimal.valueOf(minutos), 2, RoundingMode.HALF_UP);
                    onibus.setTotalPassageirosMinuto(novaMedia);
                }
                
                transporteService.listarTodos(); // Force refresh via repository save
            } catch (Exception e) {
                log.warn("Erro ao atualizar estatísticas do ônibus {}: {}", onibus.getPrefixo(), e.getMessage());
            }
        }
    }

    // A cada 10 segundos: incrementar tempo de reparo dos ônibus em EM_REPARO
    @Scheduled(fixedRate = 10000)
    public void incrementarTempoReparo() {
        List<Onibus> emReparo = transporteService.listarTodos().stream()
                .filter(o -> o.getStatus() == StatusOnibus.EM_REPARO)
                .toList();

        for (Onibus onibus : emReparo) {
            try {
                onibus.incrementarTempoEmReparo();
                transporteService.salvar(onibus);
            } catch (Exception e) {
                log.warn("Erro ao incrementar tempo de reparo do ônibus {}: {}", onibus.getPrefixo(), e.getMessage());
            }
        }
    }
}