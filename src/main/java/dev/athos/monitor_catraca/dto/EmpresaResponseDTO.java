package dev.athos.monitor_catraca.dto;

import java.time.LocalDateTime;

public class EmpresaResponseDTO {

    private Long id;
    private String nome;
    private String cnpj;
    private Integer limiteOnibusAtivos;
    private Integer limiteOnibusTotal;
    private Boolean ativa;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Long onibusAtivosCount;
    private Long onibusTotalCount;

    public EmpresaResponseDTO() {
    }

    public EmpresaResponseDTO(Long id, String nome, String cnpj, Integer limiteOnibusAtivos,
                              Integer limiteOnibusTotal, Boolean ativa, LocalDateTime createdAt,
                              LocalDateTime updatedAt, Long onibusAtivosCount, Long onibusTotalCount) {
        this.id = id;
        this.nome = nome;
        this.cnpj = cnpj;
        this.limiteOnibusAtivos = limiteOnibusAtivos;
        this.limiteOnibusTotal = limiteOnibusTotal;
        this.ativa = ativa;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.onibusAtivosCount = onibusAtivosCount;
        this.onibusTotalCount = onibusTotalCount;
    }

    public static EmpresaResponseDTO fromEntity(dev.athos.monitor_catraca.model.Empresa empresa) {
        return new EmpresaResponseDTO(
                empresa.getId(),
                empresa.getNome(),
                empresa.getCnpj(),
                empresa.getLimiteOnibusAtivos(),
                empresa.getLimiteOnibusTotal(),
                empresa.getAtiva(),
                empresa.getCreatedAt(),
                empresa.getUpdatedAt(),
                null, // onibusAtivosCount - evitar lazy loading
                null  // onibusTotalCount - evitar lazy loading
        );
    }

    public static EmpresaResponseDTO fromEntityWithCounts(dev.athos.monitor_catraca.model.Empresa empresa,
                                                            Long onibusAtivosCount, Long onibusTotalCount) {
        return new EmpresaResponseDTO(
                empresa.getId(),
                empresa.getNome(),
                empresa.getCnpj(),
                empresa.getLimiteOnibusAtivos(),
                empresa.getLimiteOnibusTotal(),
                empresa.getAtiva(),
                empresa.getCreatedAt(),
                empresa.getUpdatedAt(),
                onibusAtivosCount,
                onibusTotalCount
        );
    }

    // Getters
    public Long getId() { return id; }
    public String getNome() { return nome; }
    public String getCnpj() { return cnpj; }
    public Integer getLimiteOnibusAtivos() { return limiteOnibusAtivos; }
    public Integer getLimiteOnibusTotal() { return limiteOnibusTotal; }
    public Boolean getAtiva() { return ativa; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public Long getOnibusAtivosCount() { return onibusAtivosCount; }
    public Long getOnibusTotalCount() { return onibusTotalCount; }
}