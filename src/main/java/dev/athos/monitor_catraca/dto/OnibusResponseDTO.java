package dev.athos.monitor_catraca.dto;

import dev.athos.monitor_catraca.model.StatusOnibus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public class OnibusResponseDTO {

    private Long id;
    private String prefixo;
    private String linha;
    private Integer capacidadeMaxima;
    private Integer passageirosAtuais;
    private StatusOnibus status;
    private Integer contadorDanosSuperlotacao;
    private ParadaDTO paradaAtual;
    private BigDecimal totalPassageirosMinuto;
    private Integer minutosEmOperacao;
    private LocalDateTime ultimaAtualizacao;

    public OnibusResponseDTO() {
    }

    public OnibusResponseDTO(Long id, String prefixo, String linha, Integer capacidadeMaxima,
                             Integer passageirosAtuais, StatusOnibus status,
                             Integer contadorDanosSuperlotacao, ParadaDTO paradaAtual,
                             BigDecimal totalPassageirosMinuto, Integer minutosEmOperacao,
                             LocalDateTime ultimaAtualizacao) {
        this.id = id;
        this.prefixo = prefixo;
        this.linha = linha;
        this.capacidadeMaxima = capacidadeMaxima;
        this.passageirosAtuais = passageirosAtuais;
        this.status = status;
        this.contadorDanosSuperlotacao = contadorDanosSuperlotacao;
        this.paradaAtual = paradaAtual;
        this.totalPassageirosMinuto = totalPassageirosMinuto;
        this.minutosEmOperacao = minutosEmOperacao;
        this.ultimaAtualizacao = ultimaAtualizacao;
    }

    public static OnibusResponseDTO fromEntity(dev.athos.monitor_catraca.model.Onibus onibus) {
        ParadaDTO paradaDTO = null;
        if (onibus.getParadaAtual() != null) {
            paradaDTO = new ParadaDTO(
                    onibus.getParadaAtual().getId(),
                    onibus.getParadaAtual().getNome(),
                    onibus.getParadaAtual().getOrdem(),
                    onibus.getParadaAtual().getLatitude(),
                    onibus.getParadaAtual().getLongitude()
            );
        }

        return new OnibusResponseDTO(
                onibus.getId(),
                onibus.getPrefixo(),
                onibus.getLinha(),
                onibus.getCapacidadeMaxima(),
                onibus.getPassageirosAtuais(),
                onibus.getStatus(),
                onibus.getContadorDanosSuperlotacao(),
                paradaDTO,
                onibus.getTotalPassageirosMinuto(),
                onibus.getMinutosEmOperacao(),
                onibus.getUltimaAtualizacao()
        );
    }

    // Getters
    public Long getId() { return id; }
    public String getPrefixo() { return prefixo; }
    public String getLinha() { return linha; }
    public Integer getCapacidadeMaxima() { return capacidadeMaxima; }
    public Integer getPassageirosAtuais() { return passageirosAtuais; }
    public StatusOnibus getStatus() { return status; }
    public Integer getContadorDanosSuperlotacao() { return contadorDanosSuperlotacao; }
    public ParadaDTO getParadaAtual() { return paradaAtual; }
    public BigDecimal getTotalPassageirosMinuto() { return totalPassageirosMinuto; }
    public Integer getMinutosEmOperacao() { return minutosEmOperacao; }
    public LocalDateTime getUltimaAtualizacao() { return ultimaAtualizacao; }

    public static class ParadaDTO {
        private Long id;
        private String nome;
        private Integer ordem;
        private BigDecimal latitude;
        private BigDecimal longitude;

        public ParadaDTO() {}

        public ParadaDTO(Long id, String nome, Integer ordem, BigDecimal latitude, BigDecimal longitude) {
            this.id = id;
            this.nome = nome;
            this.ordem = ordem;
            this.latitude = latitude;
            this.longitude = longitude;
        }

        public Long getId() { return id; }
        public String getNome() { return nome; }
        public Integer getOrdem() { return ordem; }
        public BigDecimal getLatitude() { return latitude; }
        public BigDecimal getLongitude() { return longitude; }
    }
}