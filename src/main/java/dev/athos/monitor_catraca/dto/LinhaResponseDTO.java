package dev.athos.monitor_catraca.dto;

import dev.athos.monitor_catraca.model.Linha;

public class LinhaResponseDTO {

    private Long id;
    private String codigo;
    private String nome;
    private Integer totalOnibus;

    public LinhaResponseDTO() {
    }

    public LinhaResponseDTO(Long id, String codigo, String nome, Integer totalOnibus) {
        this.id = id;
        this.codigo = codigo;
        this.nome = nome;
        this.totalOnibus = totalOnibus;
    }

    public LinhaResponseDTO(Long id, String codigo, String nome, long totalOnibus) {
        this.id = id;
        this.codigo = codigo;
        this.nome = nome;
        this.totalOnibus = (int) totalOnibus;
    }

    public static LinhaResponseDTO fromEntity(Linha linha) {
        return new LinhaResponseDTO(
                linha.getId(),
                linha.getCodigo(),
                linha.getNome(),
                linha.getOnibus() != null ? linha.getOnibus().size() : 0
        );
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getCodigo() {
        return codigo;
    }

    public void setCodigo(String codigo) {
        this.codigo = codigo;
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public Integer getTotalOnibus() {
        return totalOnibus;
    }

    public void setTotalOnibus(Integer totalOnibus) {
        this.totalOnibus = totalOnibus;
    }
}
