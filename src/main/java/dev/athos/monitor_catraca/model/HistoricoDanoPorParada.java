package dev.athos.monitor_catraca.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "historico_danos_por_parada")
public class HistoricoDanoPorParada {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "onibus_id", nullable = false)
    @JsonIgnore
    private Onibus onibus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parada_id", nullable = false)
    private Parada parada;

    @Column(name = "passageiros_no_momento", nullable = false)
    private Integer passageirosNoMomento;

    @Column(name = "capacidade_maxima", nullable = false)
    private Integer capacidadeMaxima;

    @Column(name = "data_hora", nullable = false)
    private LocalDateTime dataHora;

    public HistoricoDanoPorParada() {
    }

    public HistoricoDanoPorParada(Onibus onibus, Parada parada, Integer passageirosNoMomento, Integer capacidadeMaxima) {
        this.onibus = onibus;
        this.parada = parada;
        this.passageirosNoMomento = passageirosNoMomento;
        this.capacidadeMaxima = capacidadeMaxima;
        this.dataHora = LocalDateTime.now();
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

    public Parada getParada() {
        return parada;
    }

    public void setParada(Parada parada) {
        this.parada = parada;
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
}