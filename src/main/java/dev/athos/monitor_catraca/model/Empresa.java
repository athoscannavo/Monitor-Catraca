package dev.athos.monitor_catraca.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "empresas")
public class Empresa {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 150)
    private String nome;

    @Column(unique = true, length = 18)
    private String cnpj;

    @Column(name = "limite_onibus_ativos", nullable = false)
    private Integer limiteOnibusAtivos = 20;

    @Column(name = "limite_onibus_total", nullable = false)
    private Integer limiteOnibusTotal = 100;

    @Column(nullable = false)
    private Boolean ativa = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "empresa", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @JsonIgnore
    private List<Onibus> onibus = new ArrayList<>();

    public Empresa() {
    }

    public Empresa(String nome, String cnpj) {
        this.nome = nome;
        this.cnpj = cnpj;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    // Métodos de negócio
    public long getOnibusAtivosCount() {
        return onibus.stream()
                .filter(o -> o.getStatus() == StatusOnibus.EM_OPERACAO)
                .count();
    }

    public long getOnibusTotalCount() {
        return onibus.size();
    }

    public boolean podeAdicionarOnibusAtivo() {
        return getOnibusAtivosCount() < limiteOnibusAtivos;
    }

    public boolean podeAdicionarOnibusTotal() {
        return getOnibusTotalCount() < limiteOnibusTotal;
    }

    // Getters e Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public String getCnpj() {
        return cnpj;
    }

    public void setCnpj(String cnpj) {
        this.cnpj = cnpj;
    }

    public Integer getLimiteOnibusAtivos() {
        return limiteOnibusAtivos;
    }

    public void setLimiteOnibusAtivos(Integer limiteOnibusAtivos) {
        this.limiteOnibusAtivos = limiteOnibusAtivos;
    }

    public Integer getLimiteOnibusTotal() {
        return limiteOnibusTotal;
    }

    public void setLimiteOnibusTotal(Integer limiteOnibusTotal) {
        this.limiteOnibusTotal = limiteOnibusTotal;
    }

    public Boolean getAtiva() {
        return ativa;
    }

    public void setAtiva(Boolean ativa) {
        this.ativa = ativa;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public List<Onibus> getOnibus() {
        return onibus;
    }

    public void setOnibus(List<Onibus> onibus) {
        this.onibus = onibus;
    }
}