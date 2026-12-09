package dev.athos.monitor_catraca.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "onibus")
public class Onibus {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String prefixo;

    @Column(nullable = false, length = 100)
    private String linha;

    @Column(name = "capacidade_maxima", nullable = false)
    private Integer capacidadeMaxima;

    @Column(name = "passageiros_atuais", nullable = false)
    private Integer passageirosAtuais = 0;

    @Column(name = "ultima_atualizacao", nullable = false)
    private LocalDateTime ultimaAtualizacao;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "empresa_id")
    @JsonIgnore
    private Empresa empresa;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "linha_id")
    @JsonIgnore
    private Linha linhaObj;

    @Column(name = "status", nullable = false, length = 30)
    @Enumerated(EnumType.STRING)
    private StatusOnibus status = StatusOnibus.AGUARDANDO_INICIO;

    @Column(name = "contador_danos_superlotacao", nullable = false)
    private Integer contadorDanosSuperlotacao = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parada_atual_id")
    @JsonIgnore
    private Parada paradaAtual;

    @Column(name = "total_passageiros_minuto", precision = 10, scale = 2)
    private BigDecimal totalPassageirosMinuto = BigDecimal.ZERO;

    @Column(name = "minutos_em_operacao")
    private Integer minutosEmOperacao = 0;

    @Version
    @Column(name = "version")
    private Long version;

    @Column(name = "paradas_consecutivas_superlotacao", nullable = false)
    private Integer paradasConsecutivasSuperlotacao = 0;

    @Column(name = "tempo_em_reparo_segundos", nullable = false)
    private Integer tempoEmReparoSegundos = 0;

    @Column(name = "reparo_inicio_em")
    private LocalDateTime reparoInicioEm;

    @Column(name = "numero_ordem_linha", nullable = false)
    private Integer numeroOrdemLinha = 1;

    @OneToMany(mappedBy = "onibus", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("ordem ASC")
    @JsonIgnore
    private List<Parada> paradas = new ArrayList<>();

    @OneToMany(mappedBy = "onibus", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("dataHora DESC")
    @JsonIgnore
    private List<HistoricoDanoSuperlotacao> historicoDanos = new ArrayList<>();

    public Onibus() {
    }

    public Onibus(String prefixo, String linha, Integer capacidadeMaxima, Integer passageirosAtuais) {
        this.prefixo = prefixo;
        this.linha = linha;
        this.capacidadeMaxima = capacidadeMaxima;
        this.passageirosAtuais = passageirosAtuais;
    }

    @PrePersist
    @PreUpdate
    public void atualizarTimestamp() {
        this.ultimaAtualizacao = LocalDateTime.now();
    }

    // Métodos de negócio
    public boolean isEmOperacao() {
        return this.status == StatusOnibus.EM_OPERACAO;
    }

    public boolean isEmReparo() {
        return this.status == StatusOnibus.EM_REPARO;
    }

    public boolean isAguardandoInicio() {
        return this.status == StatusOnibus.AGUARDANDO_INICIO;
    }

    public boolean isDesativado() {
        return this.status == StatusOnibus.DESATIVADO;
    }

    public double getOcupacaoPercentual() {
        if (capacidadeMaxima == null || capacidadeMaxima == 0) return 0.0;
        return (passageirosAtuais * 100.0) / capacidadeMaxima;
    }

    public boolean isSuperlotado() {
        return passageirosAtuais > capacidadeMaxima;
    }

    public int getLimiteSuperlotacao() {
        return capacidadeMaxima * 2;
    }

    // Getters e Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getPrefixo() {
        return prefixo;
    }

    public void setPrefixo(String prefixo) {
        this.prefixo = prefixo;
    }

    public String getLinha() {
        return linha;
    }

    public void setLinha(String linha) {
        this.linha = linha;
    }

    public Integer getCapacidadeMaxima() {
        return capacidadeMaxima;
    }

    public void setCapacidadeMaxima(Integer capacidadeMaxima) {
        this.capacidadeMaxima = capacidadeMaxima;
    }

    public Integer getPassageirosAtuais() {
        return passageirosAtuais;
    }

    public void setPassageirosAtuais(Integer passageirosAtuais) {
        this.passageirosAtuais = passageirosAtuais;
    }

    public LocalDateTime getUltimaAtualizacao() {
        return ultimaAtualizacao;
    }

    public void setUltimaAtualizacao(LocalDateTime ultimaAtualizacao) {
        this.ultimaAtualizacao = ultimaAtualizacao;
    }

    public Empresa getEmpresa() {
        return empresa;
    }

    public void setEmpresa(Empresa empresa) {
        this.empresa = empresa;
    }

    public StatusOnibus getStatus() {
        return status;
    }

    public void setStatus(StatusOnibus status) {
        this.status = status;
    }

    public Integer getContadorDanosSuperlotacao() {
        return contadorDanosSuperlotacao;
    }

    public void setContadorDanosSuperlotacao(Integer contadorDanosSuperlotacao) {
        this.contadorDanosSuperlotacao = contadorDanosSuperlotacao;
    }

    public void incrementarContadorDanos() {
        this.contadorDanosSuperlotacao = (this.contadorDanosSuperlotacao == null ? 0 : this.contadorDanosSuperlotacao) + 1;
    }

    public Parada getParadaAtual() {
        return paradaAtual;
    }

    public void setParadaAtual(Parada paradaAtual) {
        this.paradaAtual = paradaAtual;
    }

    public BigDecimal getTotalPassageirosMinuto() {
        return totalPassageirosMinuto;
    }

    public void setTotalPassageirosMinuto(BigDecimal totalPassageirosMinuto) {
        this.totalPassageirosMinuto = totalPassageirosMinuto;
    }

    public Integer getMinutosEmOperacao() {
        return minutosEmOperacao;
    }

    public void setMinutosEmOperacao(Integer minutosEmOperacao) {
        this.minutosEmOperacao = minutosEmOperacao;
    }

    public void incrementarMinutosEmOperacao() {
        this.minutosEmOperacao = (this.minutosEmOperacao == null ? 0 : this.minutosEmOperacao) + 1;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }

    public Integer getParadasConsecutivasSuperlotacao() {
        return paradasConsecutivasSuperlotacao;
    }

    public void setParadasConsecutivasSuperlotacao(Integer paradasConsecutivasSuperlotacao) {
        this.paradasConsecutivasSuperlotacao = paradasConsecutivasSuperlotacao;
    }

    public void incrementarParadasConsecutivasSuperlotacao() {
        this.paradasConsecutivasSuperlotacao = (this.paradasConsecutivasSuperlotacao == null ? 0 : this.paradasConsecutivasSuperlotacao) + 1;
    }

    public void resetarParadasConsecutivasSuperlotacao() {
        this.paradasConsecutivasSuperlotacao = 0;
    }

    public Integer getTempoEmReparoSegundos() {
        return tempoEmReparoSegundos;
    }

    public void setTempoEmReparoSegundos(Integer tempoEmReparoSegundos) {
        this.tempoEmReparoSegundos = tempoEmReparoSegundos;
    }

    public void incrementarTempoEmReparo() {
        this.tempoEmReparoSegundos = (this.tempoEmReparoSegundos == null ? 0 : this.tempoEmReparoSegundos) + 1;
    }

    public void resetarTempoEmReparo() {
        this.tempoEmReparoSegundos = 0;
        this.reparoInicioEm = null;
    }

    public void iniciarContagemReparo() {
        this.reparoInicioEm = LocalDateTime.now();
        this.tempoEmReparoSegundos = 0;
    }

    public LocalDateTime getReparoInicioEm() {
        return reparoInicioEm;
    }

    public void setReparoInicioEm(LocalDateTime reparoInicioEm) {
        this.reparoInicioEm = reparoInicioEm;
    }

    public Integer getNumeroOrdemLinha() {
        return numeroOrdemLinha;
    }

    public void setNumeroOrdemLinha(Integer numeroOrdemLinha) {
        this.numeroOrdemLinha = numeroOrdemLinha;
    }

    public Linha getLinhaObj() {
        return linhaObj;
    }

    public void setLinhaObj(Linha linhaObj) {
        this.linhaObj = linhaObj;
    }

    public boolean isPrimeiroOnibusDaLinha() {
        return this.numeroOrdemLinha != null && this.numeroOrdemLinha == 1;
    }

    public boolean isSegundoOnibusDaLinha() {
        return this.numeroOrdemLinha != null && this.numeroOrdemLinha == 2;
    }

    public Parada getParadaDoMeio() {
        if (paradas == null || paradas.isEmpty()) return null;
        int meio = paradas.size() / 2;
        return paradas.get(meio);
    }

    public boolean jaPassouPelaParadaDoMeio() {
        if (paradaAtual == null || paradas == null || paradas.isEmpty()) return false;
        Parada paradaDoMeio = getParadaDoMeio();
        if (paradaDoMeio == null) return false;
        int idxAtual = paradas.indexOf(paradaAtual);
        int idxMeio = paradas.indexOf(paradaDoMeio);
        return idxAtual >= idxMeio;
    }

    public List<Parada> getParadas() {
        return paradas;
    }

    public void setParadas(List<Parada> paradas) {
        this.paradas = paradas;
    }

    public void adicionarParada(Parada parada) {
        paradas.add(parada);
        parada.setOnibus(this);
    }

    public List<HistoricoDanoSuperlotacao> getHistoricoDanos() {
        return historicoDanos;
    }

    public void setHistoricoDanos(List<HistoricoDanoSuperlotacao> historicoDanos) {
        this.historicoDanos = historicoDanos;
    }

    public void adicionarHistoricoDano(HistoricoDanoSuperlotacao historico) {
        historicoDanos.add(historico);
        historico.setOnibus(this);
    }

    @OneToMany(mappedBy = "onibus", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("dataHora DESC")
    @JsonIgnore
    private List<HistoricoDanoPorParada> danosPorParada = new ArrayList<>();

    @OneToMany(mappedBy = "onibus", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("inicioTrajeto DESC")
    @JsonIgnore
    private List<EstatisticasTrajeto> trajetos = new ArrayList<>();

    public List<HistoricoDanoPorParada> getDanosPorParada() {
        return danosPorParada;
    }

    public void setDanosPorParada(List<HistoricoDanoPorParada> danosPorParada) {
        this.danosPorParada = danosPorParada;
    }

    public void adicionarDanoPorParada(HistoricoDanoPorParada dano) {
        danosPorParada.add(dano);
        dano.setOnibus(this);
    }

    public List<EstatisticasTrajeto> getTrajetos() {
        return trajetos;
    }

    public void setTrajetos(List<EstatisticasTrajeto> trajetos) {
        this.trajetos = trajetos;
    }

    public void adicionarTrajeto(EstatisticasTrajeto trajeto) {
        trajetos.add(trajeto);
        trajeto.setOnibus(this);
    }

    public Parada getProximaParada() {
        if (paradaAtual == null || paradas == null || paradas.isEmpty()) return null;
        int idx = paradas.indexOf(paradaAtual);
        if (idx < 0) return null;
        // Rota circular: após a última parada, retorna à primeira (índice 0)
        int proximoIdx = (idx + 1) % paradas.size();
        return paradas.get(proximoIdx);
    }

    public Parada getParadaAnterior() {
        if (paradaAtual == null || paradas == null || paradas.isEmpty()) return null;
        int idx = paradas.indexOf(paradaAtual);
        if (idx > 0) {
            return paradas.get(idx - 1);
        }
        return null;
    }
}