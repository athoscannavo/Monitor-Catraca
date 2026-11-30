package dev.athos.monitor_catraca.service;

import dev.athos.monitor_catraca.model.Onibus;
import dev.athos.monitor_catraca.model.StatusOnibus;
import dev.athos.monitor_catraca.repository.HistoricoDanoSuperlotacaoRepository;
import dev.athos.monitor_catraca.repository.OnibusRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TransporteServiceTest {

    @Mock
    private OnibusRepository onibusRepository;

    @Mock
    private HistoricoDanoSuperlotacaoRepository historicoDanoRepository;

    @InjectMocks
    private TransporteService transporteService;

    private Onibus criarOnibusEmOperacao(String prefixo, String linha, Integer capacidadeMaxima, Integer passageirosAtuais) {
        Onibus onibus = new Onibus(prefixo, linha, capacidadeMaxima, passageirosAtuais);
        onibus.setId(1L);
        onibus.setStatus(StatusOnibus.EM_OPERACAO);
        return onibus;
    }

    @Test
    void deveRegistrarEmbarqueDentroDaCapacidade() {
        Onibus onibus = criarOnibusEmOperacao("1042", "T1 - Estação Canoas / Centro", 45, 10);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));

        Onibus resultado = transporteService.registrarEmbarque(1L, 5);

        assertThat(resultado.getPassageirosAtuais()).isEqualTo(15);
        verify(onibusRepository).save(onibus);
    }

    @Test
    void devePermitirSuperlotacaoAteDobroDaCapacidade() {
        Onibus onibus = criarOnibusEmOperacao("1042", "T1 - Estação Canoas / Centro", 45, 42);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));

        Onibus resultado = transporteService.registrarEmbarque(1L, 10);

        assertThat(resultado.getPassageirosAtuais()).isEqualTo(52);
        verify(onibusRepository).save(onibus);
    }

    @Test
    void deveRegistrarDanoSuperlotacaoAoAtingirTresParadasConsecutivas() {
        // Capacidade 45, 2x = 90. Iniciar com 85 passageiros.
        // 1ª parada: +10 = 95 (superlotado, contador=1)
        // 2ª parada: +10 = 100 (superlotado, contador=2)  
        // 3ª parada: +10 = 100 (superlotado, contador=3) -> deve ir para reparo
        Onibus onibus = criarOnibusEmOperacao("1042", "T1 - Estação Canoas / Centro", 45, 85);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historicoDanoRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // 1ª parada: +5 passageiros (90 total = superlotado)
        Onibus resultado1 = transporteService.registrarEmbarque(1L, 5);
        assertThat(resultado1.getParadasConsecutivasSuperlotacao()).isEqualTo(1);
        assertThat(resultado1.getStatus()).isEqualTo(StatusOnibus.EM_OPERACAO);

        // 2ª parada: +5 passageiros (95 total = superlotado)
        Onibus resultado2 = transporteService.registrarEmbarque(1L, 5);
        assertThat(resultado2.getParadasConsecutivasSuperlotacao()).isEqualTo(2);
        assertThat(resultado2.getStatus()).isEqualTo(StatusOnibus.EM_OPERACAO);

        // 3ª parada: +5 passageiros (100 total = superlotado, contador >= 3) -> deve ir para reparo
        Onibus resultado3 = transporteService.registrarEmbarque(1L, 5);
        assertThat(resultado3.getPassageirosAtuais()).isEqualTo(0);
        assertThat(resultado3.getStatus()).isEqualTo(StatusOnibus.EM_REPARO);
        assertThat(resultado3.getContadorDanosSuperlotacao()).isEqualTo(1);
        verify(onibusRepository, times(5)).save(onibus); // Múltiplas chamadas de save internamente
    }

    @Test
    void deveRegistrarEmbarqueComQuantidadeZero() {
        Onibus onibus = criarOnibusEmOperacao("1042", "T1 - Estação Canoas / Centro", 45, 10);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));

        Onibus resultado = transporteService.registrarEmbarque(1L, 0);

        assertThat(resultado.getPassageirosAtuais()).isEqualTo(10);
        verify(onibusRepository).save(onibus);
    }

    @Test
    void deveRegistrarDesembarqueNormal() {
        Onibus onibus = criarOnibusEmOperacao("2085", "N161 - Mathias Velho / Niterói", 50, 20);

        when(onibusRepository.findById(2L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));

        Onibus resultado = transporteService.registrarDesembarque(2L, 6);

        assertThat(resultado.getPassageirosAtuais()).isEqualTo(14);
        verify(onibusRepository).save(onibus);
    }

    @Test
    void nuncaDevePermitirPassageirosNegativosNoDesembarque() {
        Onibus onibus = criarOnibusEmOperacao("3110", "R500 - Guajuviras / Canoas Shopping", 60, 3);

        when(onibusRepository.findById(3L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));

        Onibus resultado = transporteService.registrarDesembarque(3L, 8);

        assertThat(resultado.getPassageirosAtuais()).isEqualTo(0);
        verify(onibusRepository).save(onibus);
    }

    @Test
    void deveRegistrarDesembarqueComQuantidadeZero() {
        Onibus onibus = criarOnibusEmOperacao("2085", "N161 - Mathias Velho / Niterói", 50, 20);

        when(onibusRepository.findById(2L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));

        Onibus resultado = transporteService.registrarDesembarque(2L, 0);

        assertThat(resultado.getPassageirosAtuais()).isEqualTo(20);
        verify(onibusRepository).save(onibus);
    }

    @Test
    void deveLancarExcecaoQuandoOnibusNaoEncontrado() {
        when(onibusRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> transporteService.registrarEmbarque(999L, 5))
                .isInstanceOf(EntityNotFoundException.class)
                .hasMessageContaining("Ônibus não encontrado com ID: 999");

        verify(onibusRepository, never()).save(any());
    }

    @Test
    void deveLancarExcecaoQuandoQuantidadeEmbarqueNegativa() {
        assertThatThrownBy(() -> transporteService.registrarEmbarque(1L, -1))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("não pode ser negativa");

        verify(onibusRepository, never()).save(any());
    }

    @Test
    void deveLancarExcecaoQuandoQuantidadeDesembarqueNegativa() {
        assertThatThrownBy(() -> transporteService.registrarDesembarque(1L, -1))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("não pode ser negativa");

        verify(onibusRepository, never()).save(any());
    }

    @Test
    void deveLancarExcecaoQuandoOnibusNaoEstaEmOperacaoNoEmbarque() {
        Onibus onibus = new Onibus("1042", "T1 - Estação Canoas / Centro", 45, 10);
        onibus.setId(1L);
        onibus.setStatus(StatusOnibus.AGUARDANDO_INICIO);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));

        assertThatThrownBy(() -> transporteService.registrarEmbarque(1L, 5))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("não está em operação");

        verify(onibusRepository, never()).save(any());
    }

    @Test
    void deveLancarExcecaoQuandoOnibusNaoEstaEmOperacaoNoDesembarque() {
        Onibus onibus = new Onibus("1042", "T1 - Estação Canoas / Centro", 45, 10);
        onibus.setId(1L);
        onibus.setStatus(StatusOnibus.EM_REPARO);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));

        assertThatThrownBy(() -> transporteService.registrarDesembarque(1L, 5))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("não está em operação");

        verify(onibusRepository, never()).save(any());
    }

    @Test
    void deveRegistrarDanoSuperlotacaoEColocarEmReparoAposTresParadas() {
        // Capacidade 45, 2x = 90. Iniciar com 85 passageiros.
        // 1ª parada: +5 passageiros = 90 (superlotado, contador=1)
        // 2ª parada: +10 passageiros = 95 (superlotado, contador=2)
        // 3ª parada: +10 passageiros = 95 (superlotado, contador=3) -> deve disparar dano
        Onibus onibus = criarOnibusEmOperacao("1042", "T1 - Estação Canoas / Centro", 45, 85);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historicoDanoRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // 1ª parada: +5 passageiros (90 total = superlotado)
        Onibus resultado1 = transporteService.registrarEmbarque(1L, 5);
        assertThat(resultado1.getParadasConsecutivasSuperlotacao()).isEqualTo(1);
        assertThat(resultado1.getStatus()).isEqualTo(StatusOnibus.EM_OPERACAO);

        // 2ª parada: +5 passageiros (95 total = superlotado)
        Onibus resultado2 = transporteService.registrarEmbarque(1L, 5);
        assertThat(resultado2.getParadasConsecutivasSuperlotacao()).isEqualTo(2);
        assertThat(resultado2.getStatus()).isEqualTo(StatusOnibus.EM_OPERACAO);

        // 3ª parada: +5 passageiros (100 total = superlotado, contador >= 3) -> deve disparar dano
        Onibus resultado3 = transporteService.registrarEmbarque(1L, 5);
        assertThat(resultado3.getStatus()).isEqualTo(StatusOnibus.EM_REPARO);
        assertThat(resultado3.getPassageirosAtuais()).isEqualTo(0);
        assertThat(resultado3.getContadorDanosSuperlotacao()).isEqualTo(1);
        verify(onibusRepository, times(5)).save(onibus); // Múltiplas chamadas de save internamente
    }
}