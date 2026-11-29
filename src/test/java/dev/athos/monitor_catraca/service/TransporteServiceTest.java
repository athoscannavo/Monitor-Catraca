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
    void deveRegistrarDanoSuperlotacaoAoAtingirDobroDaCapacidade() {
        // 80 passageiros + 20 = 100, que excede 2x45=90 -> deve disparar dano
        Onibus onibus = criarOnibusEmOperacao("1042", "T1 - Estação Canoas / Centro", 45, 80);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historicoDanoRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Onibus resultado = transporteService.registrarEmbarque(1L, 20);

        // Deve ter disparado dano: passageiros = 0, status = EM_REPARO, contador = 1
        assertThat(resultado.getPassageirosAtuais()).isEqualTo(0);
        assertThat(resultado.getStatus()).isEqualTo(StatusOnibus.EM_REPARO);
        assertThat(resultado.getContadorDanosSuperlotacao()).isEqualTo(1);
        verify(onibusRepository, times(2)).save(onibus); // Uma para setar no máximo, outra para reparo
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
    void deveRegistrarDanoSuperlotacaoEColocarEmReparo() {
        Onibus onibus = criarOnibusEmOperacao("1042", "T1 - Estação Canoas / Centro", 45, 85);

        when(onibusRepository.findById(1L)).thenReturn(Optional.of(onibus));
        when(onibusRepository.save(any(Onibus.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historicoDanoRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Onibus resultado = transporteService.registrarEmbarque(1L, 10);

        assertThat(resultado.getStatus()).isEqualTo(StatusOnibus.EM_REPARO);
        assertThat(resultado.getPassageirosAtuais()).isEqualTo(0);
        assertThat(resultado.getContadorDanosSuperlotacao()).isEqualTo(1);
        verify(onibusRepository, times(2)).save(onibus); // Duas chamadas: uma para limite, outra para reparo
    }
}