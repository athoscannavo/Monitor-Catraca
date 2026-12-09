package dev.athos.monitor_catraca.model;

public enum StatusOnibus {
    AGUARDANDO_INICIO("Aguardando Início"),
    EM_OPERACAO("Em Operação"),
    EM_REPARO("Em Reparo"),
    PARADO("Parado"),
    MANUTENCAO("Manutenção"),
    DESATIVADO("Desativado");

    private final String descricao;

    StatusOnibus(String descricao) {
        this.descricao = descricao;
    }

    public String getDescricao() {
        return descricao;
    }
}