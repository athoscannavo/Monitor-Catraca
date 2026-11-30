package dev.athos.monitor_catraca.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "estatisticas_trajeto")
public class EstatisticasTrajeto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "onibus_id", nullable = false)
    @JsonIgnore
    private Onibus onibus;

    @Column(name = "inicio_trajeto", nullable = false)
    private LocalDateTime inicioTrajeto;

    @Column(name = "fim_trajeto")
    private LocalDateTime fimTrajeto;

    @Column(name = "media_superlotacao", precision = 5, scale = 2)
    private BigDecimal mediaSuperlotacao = BigDecimal.ZERO;

    @Column(name = "pico_superlotacao", precision = 5, scale = 2)
    private BigDecimal picoSuperlotacao = BigDecimal.ZERO;

    @Column(name = "total_danos")
    private Integer totalDanos = 0;

    @Column(name = "distancia_percorrida", precision = 10, scale = 2)
    private BigDecimal distanciaPercorrida = BigDecimal.ZERO;

    public EstatisticasTrajeto() {
    }

    public EstatisticasTrajeto(Onibus onibus) {
        this.onibus = onibus;
        this.inicioTrajeto = LocalDateTime.now();
    }

    // Getters e Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Onibus getOnibus() {
        return onibus;
    }

    public void setOnibus(Onibus onibus) {
        this.onibus = onibus;
    }

    public LocalDateTime getInicioTrajeto() {
        return inicioTrajeto;
    }

    public void setInicioTrajeto(LocalDateTime inicioTrajeto) {
        this.inicioTrajeto = inicioTrajeto;
    }

    public LocalDateTime getFimTrajeto() {
        return fimTrajeto;
    }

    public void setFimTrajeto(LocalDateTime fimTrajeto) {
        this.fimTrajeto = fimTrajeto;
    }

    public BigDecimal getMediaSuperlotacao() {
        return mediaSuperlotacao;
    }

    public void setMediaSuperlotacao(BigDecimal mediaSuperlotacao) {
        this.mediaSuperlotacao = mediaSuperlotacao;
    }

    public BigDecimal getPicoSuperlotacao() {
        return picoSuperlotacao;
    }

    public void setPicoSuperlotacao(BigDecimal picoSuperlotacao) {
        this.picoSuperlotacao = picoSuperlotacao;
    }

    public Integer getTotalDanos() {
        return totalDanos;
    }

    public void setTotalDanos(Integer totalDanos) {
        this.totalDanos = totalDanos;
    }

    public void incrementarTotalDanos() {
        this.totalDanos = (this.totalDanos == null ? 0 : this.totalDanos) + 1;
    }

    public BigDecimal getDistanciaPercorrida() {
        return distanciaPercorrida;
    }

    public void setDistanciaPercorrida(BigDecimal distanciaPercorrida) {
        this.distanciaPercorrida = distanciaPercorrida;
    }

    public void finalizarTrajeto() {
        this.fimTrajeto = LocalDateTime.now();
    }

    public boolean isTrajetoAtivo() {
        return fimTrajeto == null;
    }

    public void atualizarEstatisticas(double pctSuperlotacaoAtual) {
        double pctSuperlotacao = Math.max(0, pctSuperlotacaoAtual - 100.0);
        
        // Atualiza pico
        BigDecimal picoAtual = this.picoSuperlotacao != null ? this.picoSuperlotacao : BigDecimal.ZERO;
        if (BigDecimal.valueOf(pctSuperlotacao).compareTo(this.picoSuperlotacao) > 0) {
            this.picoSuperlotacao = BigDecimal.valueOf(pctSuperlotacao);
        }

        // Atualiza média móvel
        // Em produção, usar janela deslizante mais sofisticada
        // Simplificado: média acumulada
    }
}