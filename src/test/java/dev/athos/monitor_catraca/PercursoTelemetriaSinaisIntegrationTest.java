package dev.athos.monitor_catraca;

import dev.athos.monitor_catraca.model.Onibus;
import dev.athos.monitor_catraca.model.StatusOnibus;
import dev.athos.monitor_catraca.repository.OnibusRepository;
import dev.athos.monitor_catraca.service.TransporteService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Testes de percurso, telemetria granular e desacoplamento de sinais.
 *
 * Valida:
 * 1. Desacoplamento: simuladores apenas emitem sinais; núcleo processa
 * 2. Registro granular: um sinal por passageiro
 * 3. Concorrência de frota: múltiplos ônibus simultâneos sem conflitos
 * 4. Roteiro dinâmico: adapta a qualquer quantidade de paradas
 * 5. Ciclo contínuo: rota circular, voltas indefinidas
 *
 * Scheduling efetivamente desabilitado nos testes via simulacao.tick.rate=24h.
 */
@Testcontainers
@SpringBootTest
class PercursoTelemetriaSinaisIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17")
            .withDatabaseName("monitor_catraca")
            .withUsername("postgres")
            .withPassword("secret");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.flyway.enabled", () -> "true");
    }

    @Autowired
    private TransporteService transporteService;

    @Autowired
    private OnibusRepository onibusRepository;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @BeforeEach
    void limparBanco() {
        onibusRepository.deleteAllInBatch();
    }

    // ========================================================================
    // Requisito 5 (topo): Ciclo contínuo - rota circular, voltas indefinidas
    // ========================================================================

    @Test
    @Transactional
    void onibusDevePercorrerRotaCircularIndefinidamenteSemEstouroDeIndice() {
        // Dado: um ônibus em operação com 5 paradas (0-4), começando na parada 1 (não garagem)
        Onibus onibus = criarOnibusComParadas("TEST-01", "Linha Teste", 5);
        onibus.setStatus(StatusOnibus.EM_OPERACAO);
        onibus.setParadaAtual(onibus.getParadas().get(1)); // parada 1 (não garagem)
        onibus = onibusRepository.save(onibus);
        Long id = onibus.getId();

        // Quando: avança paradas em loop circular por mais voltas que o total de paradas
        int totalParadas = 5;
        int voltas = 3;
        int passagens = totalParadas * voltas + 5;

        for (int i = 0; i < passagens; i++) {
            Onibus atual = onibusRepository.findById(id).orElseThrow();
            if (atual.getParadaAtual().getOrdem() == 0) {
                // Se estiver na garagem, avança para parada 1 antes de embarcar
                atual.setParadaAtual(atual.getParadas().stream()
                        .filter(p -> p.getOrdem() == 1)
                        .findFirst()
                        .orElseThrow());
                atual = onibusRepository.save(atual);
            }
            transporteService.registrarEmbarque(atual.getId(), 1);
        }

        // Então: não houve estouro de índice; a parada atual segue válida (0 a total-1)
        Onibus finalOnibus = onibusRepository.findById(id).orElseThrow();
        int ordemAtual = finalOnibus.getParadaAtual().getOrdem();
        assertThat(ordemAtual).isBetween(0, totalParadas - 1);
    }

    // ========================================================================
    // Requisito 4: Roteiro dinâmico - não hardcoded, adapta a qualquer tamanho
    // ========================================================================

    @Test
    @Transactional
    void rotaDeveAdaptarAAQualquerQuantidadeDeParadas() {
        // Dado: linhas com tamanhos diferentes (3, 5, 10 paradas)
        Onibus onibusPequeno = criarOnibusComParadas("BUS-3", "Linha Pequena", 3);
        Onibus onibusMedio = criarOnibusComParadas("BUS-5", "Linha Media", 5);
        Onibus onibusGrande = criarOnibusComParadas("BUS-10", "Linha Grande", 10);

        onibusRepository.save(onibusPequeno);
        onibusRepository.save(onibusMedio);
        onibusRepository.save(onibusGrande);

        // Quando: avança cada ônibus pelo próprio percurso circular
        verificarPercursoCircular(onibusPequeno.getId(), 3);
        verificarPercursoCircular(onibusMedio.getId(), 5);
        verificarPercursoCircular(onibusGrande.getId(), 10);
    }

    @Transactional
    private void verificarPercursoCircular(Long onibusId, int totalParadas) {
        Onibus onibus = onibusRepository.findById(onibusId).orElseThrow();
        onibus.setStatus(StatusOnibus.EM_OPERACAO);
        onibus.setParadaAtual(onibus.getParadas().stream()
                .filter(p -> p.getOrdem() == 1)
                .findFirst()
                .orElseThrow());
        onibusRepository.save(onibus);

        // Percorre 2 voltas completas
        for (int i = 0; i < totalParadas * 2; i++) {
            Onibus atual = onibusRepository.findById(onibusId).orElseThrow();
            if (atual.getParadaAtual().getOrdem() == 0) {
                atual.setParadaAtual(atual.getParadas().stream()
                        .filter(p -> p.getOrdem() == 1)
                        .findFirst()
                        .orElseThrow());
                atual = onibusRepository.save(atual);
            }
            transporteService.registrarEmbarque(atual.getId(), 1);
        }

        // Valida que a ordem está dentro do range esperado
        Onibus finalOnibus = onibusRepository.findById(onibusId).orElseThrow();
        int ordem = finalOnibus.getParadaAtual().getOrdem();
        assertThat(ordem).isBetween(0, totalParadas - 1);
    }

    // ========================================================================
    // Requisito 3: Concorrência de frota - múltiplos ônibus simultâneos
    // ========================================================================

    @Test
    void doisOnibusDevemOperarSimultaneamenteSemConflitos() throws InterruptedException {
        // Dado: múltiplos ônibus na mesma linha, todos em operação, começando na parada 1
        int totalOnibus = 8;
        List<Long> ids = java.util.stream.IntStream.range(0, totalOnibus)
                .mapToObj(i -> {
                    Onibus o = criarOnibusComParadas("CONC-" + i, "Linha Conc", 5);
                    o.setStatus(StatusOnibus.EM_OPERACAO);
                    o.setParadaAtual(o.getParadas().get(1)); // parada 1, não garagem
                    return onibusRepository.save(o).getId();
                })
                .collect(Collectors.toList());

        // Quando: cada thread opera em seu próprio ônibus (sem estado compartilhado)
        int threads = 8;
        ExecutorService executor = Executors.newFixedThreadPool(threads);
        CountDownLatch latch = new CountDownLatch(threads);
        AtomicInteger erros = new AtomicInteger(0);

        for (int i = 0; i < threads; i++) {
            final Long id = ids.get(i);
            final boolean embarque = (i % 2 == 0);
            executor.submit(() -> {
                try {
                    for (int j = 0; j < 3; j++) {
                        if (embarque) {
                            transporteService.registrarEmbarque(id, 1);
                        } else {
                            transporteService.registrarDesembarque(id, 1);
                        }
                    }
                } catch (Exception e) {
                    erros.incrementAndGet();
                } finally {
                    latch.countDown();
                }
            });
        }

        latch.await(30, TimeUnit.SECONDS);
        executor.shutdown();

        // Então: não deve haver erros de concorrência (sem estado compartilhado)
        assertThat(erros.get()).isZero();

        // Validar que todos os ônibus ainda estão em operação (sem deadlock)
        for (Long id : ids) {
            Onibus o = onibusRepository.findById(id).orElseThrow();
            assertThat(o.getStatus()).isEqualTo(StatusOnibus.EM_OPERACAO);
        }
    }

    // ========================================================================
    // Requisito 2: Registro granular - um sinal por passageiro
    // ========================================================================

    @Test
    @Transactional
    void sinalDeveSerProcessadoUmPassageiroPorVez() {
        // Dado: um ônibus em operação, parada 1 (não garagem)
        Onibus onibus = criarOnibusComParadas("GRAN-01", "Linha Granular", 5);
        onibus.setStatus(StatusOnibus.EM_OPERACAO);
        onibus.setParadaAtual(onibus.getParadas().get(1));
        onibus = onibusRepository.save(onibus);

        Long id = onibus.getId();
        int passageirosIniciais = onibus.getPassageirosAtuais();

        // Quando: publica 3 sinais de embarque individualmente
        for (int i = 0; i < 3; i++) {
            eventPublisher.publishEvent(new dev.athos.monitor_catraca.event.SinalEmbarque(
                    this, id, "catraca_dianteira"));
        }

        // Então: cada sinal incrementou 1 passageiro (registro granular)
        Onibus atualizado = onibusRepository.findById(id).orElseThrow();
        assertThat(atualizado.getPassageirosAtuais())
                .isEqualTo(passageirosIniciais + 3);
    }

    // ========================================================================
    // Requisito: Parada 0 = Garagem - sem embarque/desembarque
    // ========================================================================

    @Test
    @Transactional
    void naoDevePermitirEmbarqueNemDesembarqueNaParada0Garagem() {
        // Dado: ônibus na parada 0 (Garagem)
        Onibus onibus = criarOnibusComParadas("GAR-01", "Linha Garagem", 5);
        onibus.setStatus(StatusOnibus.EM_OPERACAO);
        onibus.setParadaAtual(onibus.getParadas().get(0)); // ordem 0 = Garagem
        onibus = onibusRepository.save(onibus);
        Long garagemId = onibus.getId();

        // Quando: tenta embarcar e desembarcar na garagem
        assertThatThrownBy(() -> transporteService.registrarEmbarque(garagemId, 1))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Garagem");

        assertThatThrownBy(() -> transporteService.registrarDesembarque(garagemId, 1))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Garagem");

        // E: passageiros não mudaram
        Onibus inalterado = onibusRepository.findById(garagemId).orElseThrow();
        assertThat(inalterado.getPassageirosAtuais()).isEqualTo(0);
    }

    // ========================================================================
    // n1/n2 - n2 só sai quando n1 atinge parada do meio
    // ========================================================================

    @Test
    @Transactional
    void onibusN2DeveAguardarN1AtingirParadaDoMeio() {
        // Dado: dois ônibus da mesma linha, N.1 e N.2
        Onibus n1 = criarOnibusComParadas("N1-01", "Linha N1N2", 5);
        Onibus n2 = criarOnibusComParadas("N2-01", "Linha N1N2", 5);
        n1.setNumeroOrdemLinha(1);
        n2.setNumeroOrdemLinha(2);
        n1.setStatus(StatusOnibus.AGUARDANDO_INICIO);
        n2.setStatus(StatusOnibus.AGUARDANDO_INICIO);
        n1.setParadaAtual(n1.getParadas().get(0));
        n2.setParadaAtual(n2.getParadas().get(0));
        onibusRepository.save(n1);
        onibusRepository.save(n2);

        // Quando: N.1 inicia e avança até a parada do meio (índice 2 de 5)
        Onibus iniciado = transporteService.iniciarOnibus(n1.getId());
        assertThat(iniciado.getStatus()).isEqualTo(StatusOnibus.EM_OPERACAO);

        int meio = n1.getParadas().size() / 2; // 2
        Long n1Id = iniciado.getId();
        for (int i = 0; i < meio; i++) {
            Onibus atual = onibusRepository.findById(n1Id).orElseThrow();
            if (atual.getParadaAtual().getOrdem() == 0) {
                atual.setParadaAtual(atual.getParadas().stream()
                        .filter(p -> p.getOrdem() == 1)
                        .findFirst()
                        .orElseThrow());
                atual = onibusRepository.save(atual);
            }
            transporteService.registrarEmbarque(atual.getId(), 1);
        }

        // Então: N.1 passou pela parada do meio
        Onibus n1Atual = onibusRepository.findById(n1.getId()).orElseThrow();
        assertThat(n1Atual.jaPassouPelaParadaDoMeio()).isTrue();

        // E: N.2 ainda está aguardando início (não foi iniciado ainda pelo job)
        Onibus n2Atual = onibusRepository.findById(n2.getId()).orElseThrow();
        assertThat(n2Atual.getStatus()).isEqualTo(StatusOnibus.AGUARDANDO_INICIO);
    }

    // ========================================================================
    // Helpers
    // ========================================================================

    private Onibus criarOnibusComParadas(String prefixo, String linha, int totalParadas) {
        Onibus onibus = new Onibus(prefixo, linha, 60, 0);
        onibus.setStatus(StatusOnibus.AGUARDANDO_INICIO);

        for (int i = 0; i < totalParadas; i++) {
            String nome = (i == 0) ? "Garagem" : "Parada " + i;
            dev.athos.monitor_catraca.model.Parada parada =
                    new dev.athos.monitor_catraca.model.Parada(nome, i);
            onibus.adicionarParada(parada);
        }

        // Definir primeira parada como atual
        if (!onibus.getParadas().isEmpty()) {
            onibus.setParadaAtual(onibus.getParadas().get(0));
        }

        return onibus;
    }

    @Test
    void contextLoads() {
        assertThat(postgres.isRunning()).isTrue();
    }
}
