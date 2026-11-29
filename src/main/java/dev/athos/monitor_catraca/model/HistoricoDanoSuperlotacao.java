package dev.athos.monitor_catraca.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "historico_danos_superlotacao")
public class HistoricoDanoSuperlotacao {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "onibus_id", nullable = false)
    private Onibus onibus;

    @Column(name = "passageiros_no_momento", nullable = false)
    private Integer passageirosNoMomento;

    @Column(name = "capacidade_maxima", nullable = false)
    private Integer capacidadeMaxima;

    @Column(name = "data_hora", nullable = false)
    private LocalDateTime dataHora;

    @Column(name = "acao_tomada", nullable = false, length = 100)
    private String acaoTomada;

    public HistoricoDanoSuperlotacao() {
    }

    public HistoricoDanoSuperlotacao(Onibus onibus, Integer passageirosNoMomento, Integer capacidadeMaxima) {
        this.onibus = onibus;
        this.passageirosNoMomento = passageirosNoMomento;
        this.capacidadeMaxima = capacidadeMaxima;
        this.dataHora = LocalDateTime.now();
        this.acaoTomada = "PASSAGEIROS_DESEMBARCADOS_ONIBUS_EM_REPARO";
    }

    @PrePersist
    protected void onCreate() {
        if (this.dataHora == null) {
            this.dataHora = LocalDateTime.now();
        }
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

    public Integer getPassageirosNoMomento() {
        return passageirosNoMomento;
    }

    public void setPassageirosNoMomento(Integer passageirosNoMomento) {
        this.passageirosNoMomento = passageirosNoMomento;
    }

    public Integer getCapacidadeMaxima() {
        return capacidadeMaxima;
    }

    public void setCapacidadeMaxima(Integer capacidadeMaxima) {
        this.capacidadeMaxima = capacidadeMaxima;
    }

    public LocalDateTime getDataHora() {
        return dataHora;
    }

    public void setDataHora(LocalDateTime dataHora) {
        this.dataHora = dataHora;
    }

    public String getAcaoTomada() {
        return acaoTomada;
    }

    public void setAcaoTomada(String acaoTomada) {
        this.acaoTomada = acaoTomada;
    }
}