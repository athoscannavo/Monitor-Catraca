package dev.athos.monitor_catraca.repository;

import dev.athos.monitor_catraca.model.Empresa;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface EmpresaRepository extends JpaRepository<Empresa, Long> {

    Optional<Empresa> findByNome(String nome);

    Optional<Empresa> findByCnpj(String cnpj);

    boolean existsByNome(String nome);

    boolean existsByCnpj(String cnpj);
}